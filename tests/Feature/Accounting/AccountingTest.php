<?php

namespace Tests\Feature\Accounting;

use App\Models\Expense;
use App\Models\Module;
use App\Models\Payment;
use App\Models\ServiceOrder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Feature\VendorPortal\VendorPortalTestCase;

/**
 * Admin accounting: who can open it, that the numbers come out right from
 * payments / vendor payouts / expenses, and the expense CRUD. Reuses the
 * vendor-portal world-building (vendors, orders, approved invoices).
 */
class AccountingTest extends VendorPortalTestCase
{
    /** A client payment against an order. */
    private function clientPayment(string $amount, array $attributes = []): Payment
    {
        $order = $attributes['order'] ?? $this->makeOrder();
        unset($attributes['order']);

        return Model::unguarded(fn () => Payment::create(array_merge([
            'client_id' => $order->client_id,
            'payable_type' => ServiceOrder::class,
            'payable_id' => $order->id,
            'transaction_ref' => 'TX' . $this->next() . uniqid(),
            'amount' => $amount,
            'type' => 'full',
            'provider' => 'paystack',
            'status' => 'success',
            'paid_at' => now(),
        ], $attributes)));
    }

    private function expense(string $amount, array $attributes = []): Expense
    {
        return Model::unguarded(fn () => Expense::create(array_merge([
            'category' => 'software',
            'description' => 'Hosting',
            'amount' => $amount,
            'expense_date' => now()->toDateString(),
            'method' => 'bank_transfer',
        ], $attributes)));
    }

    private function wideRange(): string
    {
        return '?from=' . now()->subYears(2)->toDateString() . '&to=' . now()->toDateString();
    }

    // ---- access ----------------------------------------------------------

    public function test_admin_can_open_every_accounting_page(): void
    {
        $admin = $this->makeUser('admin');

        foreach (['', '/ledger', '/expenses'] as $suffix) {
            $this->actingAs($admin)->get('/admin/accounting' . $suffix)->assertOk();
        }
    }

    public function test_guests_and_clients_are_kept_out(): void
    {
        $this->get('/admin/accounting')->assertRedirect();
        $this->actingAs($this->makeUser('client'))->get('/admin/accounting')->assertForbidden();
    }

    public function test_staff_cannot_open_it_until_admin_grants_the_module(): void
    {
        $staff = $this->makeUser('staff');

        $this->actingAs($staff)->get('/admin/accounting')->assertForbidden();
        $this->actingAs($staff)->get('/admin/accounting/ledger')->assertForbidden();

        // Same thing the /admin/roles screen does. Saving through the model clears the module cache.
        Module::where('key', 'accounting')->firstOrFail()->update(['roles' => ['admin', 'staff']]);

        $this->actingAs($staff)->get('/admin/accounting')->assertOk();
    }

    public function test_vendors_and_advisors_never_get_in_by_default(): void
    {
        $this->actingAs($this->makeUser('vendor'))->get('/admin/accounting')->assertForbidden();
        $this->actingAs($this->makeUser('agent'))->get('/admin/accounting')->assertForbidden();
    }

    // ---- the numbers -----------------------------------------------------

    public function test_profit_is_net_income_minus_vendor_payouts_and_expenses(): void
    {
        $this->clientPayment('100000');
        // Received and later refunded: still income when it came in, a refund when it went back.
        $this->clientPayment('20000', ['status' => 'refunded', 'refunded_at' => now()]);
        // Never settled — must not count.
        $this->clientPayment('5000', ['status' => 'pending', 'paid_at' => null]);
        $this->clientPayment('7000', ['status' => 'failed', 'paid_at' => null]);

        $job = $this->approvedJob($this->makeVendor(), '100000');
        $this->makePayment($job, '30000');

        $this->expense('10000');

        $this->actingAs($this->makeUser('admin'))
            ->get('/admin/accounting')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('admin/accounting/Index')
                ->where('summary.totals.gross_income', 120000)
                ->where('summary.totals.refunds', 20000)
                ->where('summary.totals.net_income', 100000)
                ->where('summary.totals.vendor_costs', 30000)
                ->where('summary.totals.expenses', 10000)
                ->where('summary.totals.net_profit', 60000)
                ->where('summary.totals.margin', 60)
                ->where('summary.counts.income', 2)
                ->where('summary.counts.refund', 1)
            );
    }

    public function test_money_outside_the_date_range_is_left_out(): void
    {
        $this->clientPayment('1000');
        $this->clientPayment('999999', ['paid_at' => now()->subYears(5)]);
        $this->expense('500');
        $this->expense('888888', ['expense_date' => now()->subYears(5)->toDateString()]);

        $this->actingAs($this->makeUser('admin'))
            ->get('/admin/accounting' . $this->wideRange())
            ->assertInertia(fn (Assert $page) => $page
                ->where('summary.totals.gross_income', 1000)
                ->where('summary.totals.expenses', 500)
            );
    }

    public function test_a_voided_expense_stops_counting(): void
    {
        $admin = $this->makeUser('admin');
        $keep = $this->expense('2000');
        $void = $this->expense('3000');

        $this->actingAs($admin)->delete("/admin/accounting/expenses/{$void->id}")->assertRedirect();

        $this->assertSoftDeleted('expenses', ['id' => $void->id]);
        $this->assertDatabaseHas('expenses', ['id' => $keep->id, 'deleted_at' => null]);

        $this->actingAs($admin)->get('/admin/accounting')
            ->assertInertia(fn (Assert $page) => $page->where('summary.totals.expenses', 2000));
    }

    public function test_receivables_and_payables_are_what_is_still_outstanding(): void
    {
        $this->makeOrder(['amount' => '5000', 'paid' => false]);
        $this->makeOrder(['amount' => '9000', 'paid' => true]);
        $this->makeOrder(['amount' => '4000', 'paid' => false, 'status' => 'cancelled']);
        $this->makeOrder(['amount' => '0', 'paid' => false]); // quote-only line owes nothing

        $vendor = $this->makeVendor();
        $job = $this->approvedJob($vendor, '100000');
        $this->makePayment($job, '30000');
        $this->approvedJob($vendor, '50000'); // untouched invoice
        $settled = $this->approvedJob($vendor, '20000');
        $this->makePayment($settled, '20000'); // fully paid — not owed any more
        $this->makeJob($vendor, ['quote_status' => 'submitted', 'quoted_amount' => '7000']); // not approved yet

        $this->actingAs($this->makeUser('admin'))->get('/admin/accounting')
            ->assertInertia(fn (Assert $page) => $page
                ->where('summary.receivables.amount', 5000)
                ->where('summary.receivables.count', 1)
                ->where('summary.payables.amount', 120000)
                ->where('summary.payables.count', 2)
            );
    }

    public function test_disputed_vendor_payouts_are_flagged_but_still_count(): void
    {
        $job = $this->approvedJob($this->makeVendor(), '100000');
        $this->makePayment($job, '40000', ['confirmation_status' => 'disputed']);

        $this->actingAs($this->makeUser('admin'))->get('/admin/accounting')
            ->assertInertia(fn (Assert $page) => $page
                ->where('summary.totals.vendor_costs', 40000)
                ->where('summary.counts.disputed_vendor_payments', 1)
            );
    }

    // ---- ledger ----------------------------------------------------------

    public function test_ledger_lists_every_movement_and_filters_by_type_and_search(): void
    {
        $this->clientPayment('1000');
        $this->makePayment($this->approvedJob($this->makeVendor(['name' => 'Acme Filings']), '9000'), '4000');
        $this->expense('250', ['description' => 'Office kettle']);

        $admin = $this->makeUser('admin');

        $this->actingAs($admin)->get('/admin/accounting/ledger')
            ->assertInertia(fn (Assert $page) => $page
                ->component('admin/accounting/Ledger')
                ->where('entries.total', 3)
                ->where('totals.in', 1000)
                ->where('totals.out', 4250)
            );

        $this->actingAs($admin)->get('/admin/accounting/ledger?type=expense')
            ->assertInertia(fn (Assert $page) => $page->where('entries.total', 1)->where('totals.out', 250));

        $this->actingAs($admin)->get('/admin/accounting/ledger?q=acme')
            ->assertInertia(fn (Assert $page) => $page->where('entries.total', 1)->where('entries.data.0.type', 'vendor'));
    }

    public function test_malformed_query_values_do_not_break_the_pages(): void
    {
        $admin = $this->makeUser('admin');

        $this->actingAs($admin)->get('/admin/accounting?from[]=x&to=not-a-date')->assertOk();
        $this->actingAs($admin)->get('/admin/accounting/ledger?type[]=x&q[]=y')->assertOk();
        $this->actingAs($admin)->get('/admin/accounting/expenses?category[]=x&q[]=y')->assertOk();
    }

    public function test_csv_export_matches_the_ledger_and_neutralises_formulas(): void
    {
        $this->expense('250', ['description' => '=HYPERLINK("http://evil.test")']);

        $response = $this->actingAs($this->makeUser('admin'))->get('/admin/accounting/ledger/export');

        $response->assertOk();
        $this->assertStringContainsString('text/csv', $response->headers->get('Content-Type'));

        $csv = $response->streamedContent();

        $this->assertStringContainsString('Date,Reference,Type,Description', $csv);
        $this->assertStringContainsString("'=HYPERLINK", $csv);
        $this->assertStringNotContainsString(',=HYPERLINK', $csv);
        $this->assertStringContainsString('250.00', $csv);
    }

    // ---- expenses --------------------------------------------------------

    public function test_admin_can_record_edit_and_void_an_expense(): void
    {
        $admin = $this->makeUser('admin');
        $payload = [
            'category' => 'rent',
            'description' => 'October office rent',
            'amount' => '150000.50',
            'expense_date' => now()->toDateString(),
            'method' => 'bank_transfer',
        ];

        $this->actingAs($admin)->post('/admin/accounting/expenses', $payload)->assertSessionHasNoErrors();

        $expense = Expense::firstOrFail();
        $this->assertSame('EXP-001', $expense->reference);
        $this->assertSame($admin->id, $expense->recorded_by);

        $this->actingAs($admin)
            ->put("/admin/accounting/expenses/{$expense->id}", array_merge($payload, ['amount' => '99.00']))
            ->assertSessionHasNoErrors();

        $this->assertSame('99.00', $expense->fresh()->amount);

        $this->actingAs($admin)->delete("/admin/accounting/expenses/{$expense->id}");
        $this->assertSoftDeleted('expenses', ['id' => $expense->id]);
    }

    public function test_an_expense_needs_a_positive_amount_a_real_category_and_no_future_date(): void
    {
        $admin = $this->makeUser('admin');
        $ok = ['category' => 'rent', 'description' => 'Rent', 'amount' => '10', 'expense_date' => now()->toDateString(), 'method' => 'cash'];

        $this->actingAs($admin)->post('/admin/accounting/expenses', array_merge($ok, ['amount' => '0']))->assertSessionHasErrors('amount');
        $this->actingAs($admin)->post('/admin/accounting/expenses', array_merge($ok, ['amount' => '-5']))->assertSessionHasErrors('amount');
        $this->actingAs($admin)->post('/admin/accounting/expenses', array_merge($ok, ['category' => 'yachts']))->assertSessionHasErrors('category');
        $this->actingAs($admin)->post('/admin/accounting/expenses', array_merge($ok, ['expense_date' => now()->addDays(3)->toDateString()]))->assertSessionHasErrors('expense_date');
        $this->actingAs($admin)->post('/admin/accounting/expenses', array_merge($ok, ['method' => 'barter']))->assertSessionHasErrors('method');

        $this->assertDatabaseCount('expenses', 0);
    }

    public function test_voiding_the_latest_expense_does_not_make_the_next_reference_collide(): void
    {
        $admin = $this->makeUser('admin');
        $payload = ['category' => 'other', 'description' => 'x', 'amount' => '1', 'expense_date' => now()->toDateString(), 'method' => 'cash'];

        $this->actingAs($admin)->post('/admin/accounting/expenses', $payload);
        $this->actingAs($admin)->post('/admin/accounting/expenses', $payload);
        $this->actingAs($admin)->delete('/admin/accounting/expenses/' . Expense::where('reference', 'EXP-002')->value('id'));
        $this->actingAs($admin)->post('/admin/accounting/expenses', $payload)->assertSessionHasNoErrors();

        $this->assertSame(['EXP-001', 'EXP-002', 'EXP-003'], Expense::withTrashed()->orderBy('id')->pluck('reference')->all());
    }

    public function test_a_receipt_is_stored_privately_and_served_only_to_those_with_access(): void
    {
        Storage::fake('local');
        $admin = $this->makeUser('admin');

        $this->actingAs($admin)->post('/admin/accounting/expenses', [
            'category' => 'software',
            'description' => 'Domain renewal',
            'amount' => '12000',
            'expense_date' => now()->toDateString(),
            'method' => 'card',
            'receipt' => UploadedFile::fake()->create('receipt.pdf', 120, 'application/pdf'),
        ])->assertSessionHasNoErrors();

        $expense = Expense::firstOrFail();
        Storage::disk('local')->assertExists($expense->receipt_path);

        $this->actingAs($admin)->get("/admin/accounting/expenses/{$expense->id}/receipt")->assertOk();
        $this->actingAs($this->makeUser('staff'))->get("/admin/accounting/expenses/{$expense->id}/receipt")->assertForbidden();
        $this->actingAs($this->makeUser('client'))->get("/admin/accounting/expenses/{$expense->id}/receipt")->assertForbidden();

        // The page learns that a receipt exists, never where it lives on disk.
        $response = $this->actingAs($admin)->get('/admin/accounting/expenses');
        $response->assertInertia(fn (Assert $page) => $page->where('expenses.data.0.has_receipt', true));
        $this->assertStringNotContainsString('expense-receipts', $response->getContent());
    }

    public function test_receipts_must_be_pdf_or_images(): void
    {
        Storage::fake('local');

        $this->actingAs($this->makeUser('admin'))->post('/admin/accounting/expenses', [
            'category' => 'other',
            'description' => 'x',
            'amount' => '1',
            'expense_date' => now()->toDateString(),
            'method' => 'cash',
            'receipt' => UploadedFile::fake()->create('payload.php', 5, 'application/x-php'),
        ])->assertSessionHasErrors('receipt');
    }
}
