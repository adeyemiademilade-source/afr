<?php

namespace Tests\Feature\ClientPortal;

use App\Models\Payment;
use Database\Seeders\ModuleSeeder;
use Illuminate\Database\Eloquent\Model;
use Tests\Feature\AdvisorPortal\AdvisorPortalTestCase;

/**
 * Confirming a bank transfer (Admin\PaymentController::confirm()) records
 * the confirming user — admins and staff have no Advisor row, so
 * payments.confirmed_by alone never said who did it.
 */
class PaymentConfirmerTest extends AdvisorPortalTestCase
{
    public function test_an_admin_confirming_a_transfer_is_recorded(): void
    {
        $admin = $this->makeUser('admin');
        $payment = $this->pendingTransfer();

        $this->actingAs($admin)
            ->patch(route('admin.payments.confirm', $payment))
            ->assertSessionHasNoErrors();

        $payment->refresh();

        $this->assertSame('success', $payment->status);
        $this->assertSame($admin->id, $payment->confirmed_by_user_id);
        $this->assertNotNull($payment->confirmed_at);
        $this->assertNull($payment->confirmed_by); // no advisor row for an admin
        $this->assertSame($admin->id, $payment->confirmedByUser->id);
    }

    public function test_a_staff_member_confirming_a_transfer_is_recorded(): void
    {
        $this->seed(ModuleSeeder::class); // staff reach payments via the module table
        $staff = $this->makeUser('staff');
        $payment = $this->pendingTransfer();

        $this->actingAs($staff)->patch(route('admin.payments.confirm', $payment));

        $this->assertSame($staff->id, $payment->fresh()->confirmed_by_user_id);
    }

    public function test_a_payment_that_cannot_be_confirmed_records_nobody(): void
    {
        $admin = $this->makeUser('admin');
        $payment = $this->pendingTransfer();
        $payment->update(['status' => 'failed']);

        $this->actingAs($admin)
            ->patch(route('admin.payments.confirm', $payment))
            ->assertSessionHasErrors('payment');

        $this->assertNull($payment->fresh()->confirmed_by_user_id);
    }

    public function test_the_payments_list_names_who_confirmed_each_payment(): void
    {
        $admin = $this->makeUser('admin');
        $payment = $this->pendingTransfer();
        $this->actingAs($admin)->patch(route('admin.payments.confirm', $payment));

        $this->actingAs($admin)
            ->get(route('admin.payments.index'))
            ->assertInertia(fn ($page) => $page
                ->where('payments.data.0.confirmed_by_user.id', $admin->id));
    }

    private function pendingTransfer(): Payment
    {
        $client = $this->makeClient();
        $order = $this->unpaidOrder(['client_id' => $client->id]);

        return Model::unguarded(fn () => Payment::create([
            'client_id' => $client->id,
            'payable_type' => $order::class,
            'payable_id' => $order->id,
            'amount' => 5000,
            'type' => 'full',
            'provider' => 'bank_transfer',
            'status' => 'pending',
            'meta' => ['submitted_transaction_ref' => 'REF' . $this->next()],
            'transaction_ref' => 'MANUAL_' . $this->next(),
        ]));
    }
}
