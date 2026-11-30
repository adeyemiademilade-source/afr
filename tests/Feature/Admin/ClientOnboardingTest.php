<?php

namespace Tests\Feature\Admin;

use App\Models\Client;
use App\Models\Engagement;
use App\Models\Payment;
use App\Models\PaymentChargeSetting;
use App\Models\ServiceOrder;
use App\Models\User;
use App\Notifications\ClientInvoiceNotification;
use App\Notifications\ClientOnboardedNotification;
use App\Notifications\PaymentConfirmedNotification;
use App\Support\PasswordPolicy;
use App\Support\TemporaryPassword;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Validator;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Feature\AdvisorPortal\AdvisorPortalTestCase;

/**
 * Admin > Clients > Add new client, and the billing actions on the client
 * page: add services, record a payment, email an invoice.
 */
class ClientOnboardingTest extends AdvisorPortalTestCase
{
    private function newClientPayload(array $overrides = []): array
    {
        return array_merge([
            'name' => 'Ada Obi',
            'email' => 'ada@example.test',
            'phone' => '+234 801 234 5678',
            'date_of_birth' => '1990-04-12',
            'nationality' => 'Nigerian',
            'occupation' => 'Architect',
            'address' => '12 Marina Road',
            'city' => 'Lagos',
            'state' => 'Lagos',
            'kyc_status' => 'pending',
            'send_welcome' => true,
        ], $overrides);
    }

    /** An unpaid standalone order of $price for $client. */
    private function orderFor(Client $client, string $price = '5000', array $attributes = []): ServiceOrder
    {
        return Model::unguarded(fn () => ServiceOrder::create(array_merge([
            'client_id' => $client->id,
            'service_id' => $this->makeService('Filing', $price)->id,
            'status' => 'pending_payment',
            'amount' => $price,
            'paid' => false,
        ], $attributes)));
    }

    /* ------------------------------ onboarding ------------------------------ */

    public function test_the_add_client_form_renders_for_an_admin(): void
    {
        $this->actingAs($this->makeUser('admin'))
            ->get(route('admin.clients.create'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('admin/clients/Create'));
    }

    public function test_an_admin_can_onboard_a_client_who_is_emailed_their_sign_in_details(): void
    {
        $admin = $this->makeUser('admin');
        $advisor = $this->makeAdvisor();

        $response = $this->actingAs($admin)->post(route('admin.clients.store'), $this->newClientPayload([
            'advisor_id' => $advisor->id,
            'password' => 'Str0ng!Passw0rd#1',
        ]));

        $user = User::where('email', 'ada@example.test')->firstOrFail();
        $client = Client::where('email', 'ada@example.test')->firstOrFail();

        $response->assertSessionHasNoErrors()->assertRedirect(route('admin.clients.show', $client));

        // Login: a verified client account, so Settings > Security (password
        // change) is open to them from the first sign-in.
        $this->assertSame('client', $user->role);
        $this->assertNotNull($user->email_verified_at);
        $this->assertTrue(Hash::check('Str0ng!Passw0rd#1', $user->password));
        $this->assertSame('Architect', $user->occupation);
        $this->assertSame('1990-04-12', $user->date_of_birth->toDateString());

        // CRM record, linked, with the audit trail.
        $this->assertSame($user->id, $client->user_id);
        $this->assertSame('Lagos, Lagos', $client->location);
        $this->assertSame($advisor->id, $client->advisor_id);
        $this->assertSame($admin->id, $client->onboarded_by_user_id);
        $this->assertNotNull($client->onboarded_at);
        $this->assertNotNull($client->welcome_sent_at);

        Notification::assertSentTo($user, ClientOnboardedNotification::class, function (ClientOnboardedNotification $n) use ($user) {
            $mail = $n->toMail($user);
            $text = implode("\n", $mail->introLines).' '.implode("\n", $mail->outroLines);

            return $n->temporaryPassword === 'Str0ng!Passw0rd#1'
                && str_contains($text, 'ada@example.test')
                // The email says the password can be changed from the portal.
                && str_contains($text, 'change this password at any time')
                && ! array_key_exists('temporaryPassword', $n->toArray($user));
        });
    }

    public function test_a_blank_password_gets_a_generated_one_that_meets_the_policy_and_works(): void
    {
        $this->actingAs($this->makeUser('admin'))
            ->post(route('admin.clients.store'), $this->newClientPayload())
            ->assertSessionHasNoErrors();

        $user = User::where('email', 'ada@example.test')->firstOrFail();
        $sent = null;

        Notification::assertSentTo($user, ClientOnboardedNotification::class, function ($n) use (&$sent) {
            $sent = $n->temporaryPassword;

            return true;
        });

        $this->assertTrue(Hash::check($sent, $user->password));
        $this->assertTrue(Validator::make(['p' => $sent], ['p' => PasswordPolicy::rule()])->passes());
    }

    public function test_with_the_welcome_email_switched_off_the_password_is_handed_to_the_admin_once(): void
    {
        $this->actingAs($this->makeUser('admin'))
            ->post(route('admin.clients.store'), $this->newClientPayload(['send_welcome' => false]))
            ->assertSessionHas('temporary_password');

        Notification::assertNothingSent();
        $this->assertNull(Client::where('email', 'ada@example.test')->value('welcome_sent_at'));
    }

    public function test_an_email_that_already_has_an_account_is_refused(): void
    {
        $existing = $this->makeUser('client');

        $this->actingAs($this->makeUser('admin'))
            ->post(route('admin.clients.store'), $this->newClientPayload(['email' => $existing->email]))
            ->assertSessionHasErrors('email');

        $this->assertSame(0, Client::where('name', 'Ada Obi')->count());
    }

    public function test_an_unverified_advisor_cannot_be_assigned_at_onboarding(): void
    {
        $advisor = $this->makeAdvisor(['verification_status' => 'pending']);

        $this->actingAs($this->makeUser('admin'))
            ->post(route('admin.clients.store'), $this->newClientPayload(['advisor_id' => $advisor->id]))
            ->assertSessionHasErrors('advisor_id');

        $this->assertNull(User::where('email', 'ada@example.test')->first());
    }

    public function test_a_client_cannot_use_the_onboarding_form(): void
    {
        $this->actingAs($this->makeUser('client'))
            ->post(route('admin.clients.store'), $this->newClientPayload())
            ->assertForbidden();

        $this->assertNull(User::where('email', 'ada@example.test')->first());
    }

    public function test_resending_the_welcome_email_sets_a_fresh_temporary_password(): void
    {
        $client = $this->makeClient();
        $before = $client->user->password;

        $this->actingAs($this->makeUser('admin'))
            ->post(route('admin.clients.resend-welcome', $client))
            ->assertSessionHasNoErrors();

        $this->assertNotSame($before, $client->user->fresh()->password);
        Notification::assertSentTo($client->user, ClientOnboardedNotification::class);
    }

    public function test_generated_temporary_passwords_always_satisfy_the_password_policy(): void
    {
        for ($i = 0; $i < 200; $i++) {
            $password = TemporaryPassword::generate();

            $this->assertTrue(
                Validator::make(['p' => $password], ['p' => PasswordPolicy::rule()])->passes(),
                "Generated password failed the policy: {$password}"
            );
        }
    }

    /* ------------------------------ add service ------------------------------ */

    public function test_adding_services_creates_unpaid_orders_at_list_price_or_the_overridden_price(): void
    {
        $client = $this->makeClient();
        $listed = $this->makeService('Listed', '5000');
        $custom = $this->makeService('Custom', '8000');

        $this->actingAs($this->makeUser('admin'))
            ->post(route('admin.clients.orders.store', $client), [
                'lines' => [
                    ['service_id' => $listed->id, 'amount' => null],
                    ['service_id' => $custom->id, 'amount' => '6500'],
                ],
                'notes' => 'Agreed on the phone',
            ])
            ->assertSessionHasNoErrors();

        $orders = ServiceOrder::where('client_id', $client->id)->orderBy('id')->get();

        $this->assertCount(2, $orders);
        $this->assertSame('5000.00', $orders[0]->amount);
        $this->assertSame('6500.00', $orders[1]->amount);
        $this->assertSame('pending_payment', $orders[0]->status);
        $this->assertFalse((bool) $orders[0]->paid);
        $this->assertNull($orders[0]->engagement_id);
        $this->assertSame('Agreed on the phone', $orders[0]->notes);
    }

    public function test_a_service_with_no_fixed_price_needs_an_amount(): void
    {
        $client = $this->makeClient();
        $service = $this->makeService('On quote', '1');
        $service->forceFill(['price' => null])->save();

        $this->actingAs($this->makeUser('admin'))
            ->post(route('admin.clients.orders.store', $client), ['lines' => [['service_id' => $service->id, 'amount' => null]]])
            ->assertSessionHasErrors('lines.0.amount');

        $this->assertSame(0, ServiceOrder::where('client_id', $client->id)->count());
    }

    public function test_adding_a_service_can_email_the_invoice_straight_away(): void
    {
        $client = $this->makeClient();
        $service = $this->makeService('Filing', '5000');

        $this->actingAs($this->makeUser('admin'))
            ->post(route('admin.clients.orders.store', $client), [
                'lines' => [['service_id' => $service->id]],
                'send_invoice' => true,
            ])
            ->assertSessionHasNoErrors();

        Notification::assertSentTo($client->user, ClientInvoiceNotification::class, fn ($n) => $n->totals['due'] === 5000.0);
        $this->assertNotNull(ServiceOrder::where('client_id', $client->id)->first()->details['invoice']['reference'] ?? null);
    }

    /* ------------------------------ record payment ------------------------------ */

    public function test_recording_a_full_payment_registers_the_transaction_and_settles_the_order(): void
    {
        $admin = $this->makeUser('admin');
        $client = $this->makeClient();
        $order = $this->orderFor($client, '5000');

        $this->actingAs($admin)
            ->post(route('admin.clients.orders.payments.store', [$client, $order]), [
                'type' => 'full',
                'provider' => 'bank_transfer',
                'reference' => 'GTB-778812',
                'note' => 'Paid at the branch',
            ])
            ->assertSessionHasNoErrors();

        $payment = Payment::firstOrFail();
        $order->refresh();

        $this->assertSame('5000.00', $payment->amount);
        $this->assertSame('5000.00', $payment->subtotal);
        $this->assertSame('success', $payment->status);
        $this->assertSame('full', $payment->type);
        $this->assertSame('bank_transfer', $payment->provider);
        $this->assertSame(ServiceOrder::class, $payment->payable_type);
        $this->assertSame($order->id, $payment->payable_id);
        $this->assertSame($client->id, $payment->client_id);
        $this->assertSame($admin->id, $payment->confirmed_by_user_id);
        $this->assertNotNull($payment->confirmed_at);
        $this->assertNotNull($payment->paid_at);
        $this->assertStringStartsWith('MANUAL_', $payment->transaction_ref);
        $this->assertSame('GTB-778812', $payment->meta['external_reference']);

        $this->assertTrue((bool) $order->paid);
        $this->assertSame('in_progress', $order->status);

        // Lifetime value follows the money.
        $this->assertSame('5000.00', $client->fresh()->lifetime_value);

        // The client is emailed the invoice receipt (PDF attached by the notification).
        Notification::assertSentTo($client->user, PaymentConfirmedNotification::class, fn ($n) => $n->payment->is($payment));
    }

    public function test_vat_is_added_to_the_amount_and_split_out_on_the_payment(): void
    {
        PaymentChargeSetting::current()->update(['vat_enabled' => true, 'vat_rate' => 7.5]);

        $client = $this->makeClient();
        $order = $this->orderFor($client, '10000');

        $this->actingAs($this->makeUser('admin'))
            ->post(route('admin.clients.orders.payments.store', [$client, $order]), ['type' => 'full', 'provider' => 'other'])
            ->assertSessionHasNoErrors();

        $payment = Payment::firstOrFail();

        $this->assertSame('10750.00', $payment->amount);
        $this->assertSame('10000.00', $payment->subtotal);
        $this->assertSame('750.00', $payment->vat_amount);
        $this->assertSame('7.50', $payment->vat_rate);
        // Lifetime value is the price, not the VAT collected on top.
        $this->assertSame('10000.00', $client->fresh()->lifetime_value);
    }

    public function test_a_deposit_leaves_the_order_unpaid_and_the_balance_settles_it(): void
    {
        $client = $this->makeClient();
        $order = $this->orderFor($client, '5000');
        $admin = $this->makeUser('admin');
        $url = route('admin.clients.orders.payments.store', [$client, $order]);

        $this->actingAs($admin)->post($url, ['type' => 'deposit', 'amount' => '2000', 'provider' => 'bank_transfer'])
            ->assertSessionHasNoErrors();

        $this->assertFalse((bool) $order->fresh()->paid);
        $this->assertSame('pending_payment', $order->fresh()->status);

        // Full is no longer valid once part of it has been paid.
        $this->actingAs($admin)->post($url, ['type' => 'full', 'provider' => 'bank_transfer'])
            ->assertSessionHasErrors('type');

        $this->actingAs($admin)->post($url, ['type' => 'balance', 'provider' => 'bank_transfer'])
            ->assertSessionHasNoErrors();

        $this->assertTrue((bool) $order->fresh()->paid);
        $this->assertSame('in_progress', $order->fresh()->status);
        $this->assertSame(2, Payment::count());
        $this->assertSame('5000.00', number_format((float) Payment::sum('amount'), 2, '.', ''));
        $this->assertSame('5000.00', $client->fresh()->lifetime_value);
    }

    public function test_a_deposit_must_be_less_than_what_is_still_due(): void
    {
        $client = $this->makeClient();
        $order = $this->orderFor($client, '5000');

        $this->actingAs($this->makeUser('admin'))
            ->post(route('admin.clients.orders.payments.store', [$client, $order]), ['type' => 'deposit', 'amount' => '5000', 'provider' => 'other'])
            ->assertSessionHasErrors('amount');

        $this->assertSame(0, Payment::count());
    }

    public function test_an_order_cannot_be_paid_twice(): void
    {
        $client = $this->makeClient();
        $order = $this->orderFor($client, '5000');
        $admin = $this->makeUser('admin');
        $url = route('admin.clients.orders.payments.store', [$client, $order]);

        $this->actingAs($admin)->post($url, ['type' => 'full', 'provider' => 'bank_transfer']);
        $this->actingAs($admin)->post($url, ['type' => 'full', 'provider' => 'bank_transfer'])
            ->assertSessionHasErrors('payment');

        $this->assertSame(1, Payment::count());
    }

    public function test_a_payment_already_awaiting_confirmation_blocks_a_second_one(): void
    {
        $client = $this->makeClient();
        $order = $this->orderFor($client, '5000');

        // The client uploaded a bank-transfer proof that staff haven't confirmed yet.
        Payment::create([
            'client_id' => $client->id,
            'payable_type' => ServiceOrder::class,
            'payable_id' => $order->id,
            'amount' => 5000,
            'type' => 'full',
            'provider' => 'bank_transfer',
            'status' => 'pending',
            'transaction_ref' => 'MANUAL_PENDING1',
        ]);

        $this->actingAs($this->makeUser('admin'))
            ->post(route('admin.clients.orders.payments.store', [$client, $order]), ['type' => 'full', 'provider' => 'bank_transfer'])
            ->assertSessionHasErrors('payment');

        $this->assertSame(1, Payment::count());
    }

    public function test_an_order_of_another_client_is_not_reachable_through_this_client(): void
    {
        $client = $this->makeClient();
        $other = $this->makeClient();
        $order = $this->orderFor($other, '5000');

        $this->actingAs($this->makeUser('admin'))
            ->post(route('admin.clients.orders.payments.store', [$client, $order]), ['type' => 'full', 'provider' => 'other'])
            ->assertNotFound();

        $this->assertSame(0, Payment::count());
    }

    public function test_refunding_a_payment_takes_it_out_of_lifetime_value(): void
    {
        $client = $this->makeClient();
        $order = $this->orderFor($client, '5000');

        $this->actingAs($this->makeUser('admin'))
            ->post(route('admin.clients.orders.payments.store', [$client, $order]), ['type' => 'full', 'provider' => 'bank_transfer']);

        $this->assertSame('5000.00', $client->fresh()->lifetime_value);

        Payment::firstOrFail()->refund();

        $this->assertSame('0.00', $client->fresh()->lifetime_value);
    }

    /* ------------------------------ send invoice ------------------------------ */

    public function test_sending_an_invoice_emails_the_totals_for_the_unpaid_orders_and_stamps_them(): void
    {
        PaymentChargeSetting::current()->update(['vat_enabled' => true, 'vat_rate' => 7.5]);

        $client = $this->makeClient();
        $a = $this->orderFor($client, '10000');
        $b = $this->orderFor($client, '2000');
        $paid = $this->orderFor($client, '3000', ['paid' => true, 'status' => 'in_progress']);

        $this->actingAs($this->makeUser('admin'))
            ->post(route('admin.clients.invoices.send', $client), ['note' => 'Due within 7 days'])
            ->assertSessionHasNoErrors();

        Notification::assertSentTo($client->user, ClientInvoiceNotification::class, function (ClientInvoiceNotification $n) {
            return count($n->lines) === 2
                && $n->totals['subtotal'] === 12000.0
                && $n->totals['vat'] === 900.0
                && $n->totals['due'] === 12900.0
                && $n->note === 'Due within 7 days'
                && str_starts_with($n->reference, 'INV-');
        });

        $this->assertNotNull($a->fresh()->details['invoice']['sent_at']);
        $this->assertSame($a->fresh()->details['invoice']['reference'], $b->fresh()->details['invoice']['reference']);
        $this->assertArrayNotHasKey('invoice', $paid->fresh()->details ?? []);
    }

    public function test_an_invoice_can_be_limited_to_chosen_orders_and_shows_only_what_is_still_due(): void
    {
        $client = $this->makeClient();
        $a = $this->orderFor($client, '5000');
        $b = $this->orderFor($client, '7000');
        $admin = $this->makeUser('admin');

        // 2,000 already received on $a.
        $this->actingAs($admin)->post(route('admin.clients.orders.payments.store', [$client, $a]), ['type' => 'deposit', 'amount' => '2000', 'provider' => 'other']);

        $this->actingAs($admin)
            ->post(route('admin.clients.invoices.send', $client), ['order_ids' => [$a->id]])
            ->assertSessionHasNoErrors();

        Notification::assertSentTo($client->user, ClientInvoiceNotification::class, function ($n) {
            return count($n->lines) === 1 && $n->totals['paid'] === 2000.0 && $n->totals['due'] === 3000.0;
        });
        $this->assertArrayNotHasKey('invoice', $b->fresh()->details ?? []);
    }

    public function test_there_is_nothing_to_invoice_when_everything_is_paid(): void
    {
        $client = $this->makeClient();
        $this->orderFor($client, '3000', ['paid' => true, 'status' => 'in_progress']);

        $this->actingAs($this->makeUser('admin'))
            ->post(route('admin.clients.invoices.send', $client))
            ->assertSessionHasErrors('invoice');

        Notification::assertNotSentTo($client->user, ClientInvoiceNotification::class);
    }

    /* ------------------------------ bundles ------------------------------ */

    private function bundleFor(Client $client, array $prices = ['5000', '3000']): Engagement
    {
        $service = fn (string $price) => $this->makeService('Bundled', $price);

        $this->actingAs($this->makeUser('admin'))
            ->post(route('admin.clients.orders.store', $client), [
                'lines' => collect($prices)->map(fn ($p) => ['service_id' => $service($p)->id])->all(),
                'bundle' => true,
            ])
            ->assertSessionHasNoErrors();

        return Engagement::where('client_id', $client->id)->firstOrFail();
    }

    public function test_bundling_services_creates_one_case_holding_all_the_orders(): void
    {
        $client = $this->makeClient();
        $bundle = $this->bundleFor($client);

        $this->assertSame('cart', $bundle->source);
        $this->assertSame(2, $bundle->serviceOrders()->count());
        $this->assertSame(8000.0, (float) $bundle->amount);
        // Nothing is left over as a standalone order.
        $this->assertSame(0, ServiceOrder::where('client_id', $client->id)->whereNull('engagement_id')->count());
    }

    public function test_bundling_is_optional_and_needs_two_services(): void
    {
        $client = $this->makeClient();
        $admin = $this->makeUser('admin');

        $this->actingAs($admin)->post(route('admin.clients.orders.store', $client), [
            'lines' => [['service_id' => $this->makeService()->id]],
            'bundle' => true,
        ]);
        $this->actingAs($admin)->post(route('admin.clients.orders.store', $client), [
            'lines' => [['service_id' => $this->makeService()->id], ['service_id' => $this->makeService()->id]],
            'bundle' => false,
        ]);

        $this->assertSame(0, Engagement::count());
        $this->assertSame(3, ServiceOrder::whereNull('engagement_id')->count());
    }

    public function test_one_payment_settles_every_service_in_the_bundle(): void
    {
        PaymentChargeSetting::current()->update(['vat_enabled' => true, 'vat_rate' => 10]);

        $client = $this->makeClient();
        $bundle = $this->bundleFor($client);

        $this->actingAs($this->makeUser('admin'))
            ->post(route('admin.clients.bundles.payments.store', [$client, $bundle]), ['type' => 'full', 'provider' => 'bank_transfer'])
            ->assertSessionHasNoErrors();

        $payment = Payment::firstOrFail();

        $this->assertSame(1, Payment::count());
        $this->assertSame(Engagement::class, $payment->payable_type);
        $this->assertSame('8800.00', $payment->amount);
        $this->assertSame('8000.00', $payment->subtotal);
        $this->assertSame('800.00', $payment->vat_amount);

        foreach ($bundle->serviceOrders()->get() as $order) {
            $this->assertTrue((bool) $order->paid);
            $this->assertSame('in_progress', $order->status);
        }

        // The invoice receipt lists each service, not one lump sum.
        $this->assertCount(2, $payment->fresh()->invoiceLines());
        $this->assertSame('Service Bundle (' . $bundle->reference . ')', $payment->payableLabel());
        $this->assertSame('8000.00', $client->fresh()->lifetime_value);
        Notification::assertSentTo($client->user, PaymentConfirmedNotification::class);
    }

    public function test_a_bundle_cannot_be_paid_twice(): void
    {
        $client = $this->makeClient();
        $bundle = $this->bundleFor($client);
        $admin = $this->makeUser('admin');
        $url = route('admin.clients.bundles.payments.store', [$client, $bundle]);

        $this->actingAs($admin)->post($url, ['type' => 'full', 'provider' => 'other']);
        $this->actingAs($admin)->post($url, ['type' => 'full', 'provider' => 'other'])->assertSessionHasErrors('payment');

        $this->assertSame(1, Payment::count());
    }

    public function test_a_bundle_is_invoiced_as_one_unit(): void
    {
        $client = $this->makeClient();
        $this->bundleFor($client);

        $this->actingAs($this->makeUser('admin'))
            ->post(route('admin.clients.invoices.send', $client))
            ->assertSessionHasNoErrors();

        Notification::assertSentTo($client->user, ClientInvoiceNotification::class, fn ($n) => count($n->lines) === 2 && $n->totals['due'] === 8000.0);
    }

    public function test_a_bundle_of_another_client_is_not_reachable(): void
    {
        $client = $this->makeClient();
        $bundle = $this->bundleFor($this->makeClient());

        $this->actingAs($this->makeUser('admin'))
            ->post(route('admin.clients.bundles.payments.store', [$client, $bundle]), ['type' => 'full', 'provider' => 'other'])
            ->assertNotFound();
    }
}
