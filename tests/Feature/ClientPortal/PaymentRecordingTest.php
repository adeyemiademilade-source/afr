<?php

namespace Tests\Feature\ClientPortal;

use App\Models\Payment;
use Database\Seeders\ModuleSeeder;
use Illuminate\Database\Eloquent\Model;
use Tests\Feature\AdvisorPortal\AdvisorPortalTestCase;

/**
 * Recording a payment by hand and correcting one
 * (Admin\PaymentController::store()/update(), routed under module:payments).
 * A payment that settles an order has to mark it paid the same way the
 * Paystack and bank-transfer paths do, and say who accepted the money.
 */
class PaymentRecordingTest extends AdvisorPortalTestCase
{
    public function test_a_full_payment_recorded_as_received_marks_a_standalone_order_paid(): void
    {
        $admin = $this->makeUser('admin');
        $order = $this->unpaidOrder();

        $this->actingAs($admin)
            ->post(route('admin.payments.store'), $this->payload('service-order', $order))
            ->assertSessionHasNoErrors();

        $order->refresh();
        $payment = Payment::firstOrFail();

        $this->assertTrue((bool) $order->paid);
        $this->assertSame('in_progress', $order->status);
        $this->assertSame($admin->id, $payment->confirmed_by_user_id);
        $this->assertNotNull($payment->confirmed_at);
    }

    public function test_it_marks_every_live_order_in_an_engagement_paid_and_leaves_cancelled_ones_alone(): void
    {
        $admin = $this->makeUser('admin');
        $client = $this->makeClient();
        $engagement = $this->makeEngagement($client);
        $a = $this->unpaidOrder(['engagement' => $engagement]);
        $b = $this->unpaidOrder(['engagement' => $engagement]);
        $cancelled = $this->unpaidOrder(['engagement' => $engagement, 'status' => 'cancelled']);

        $this->actingAs($admin)
            ->post(route('admin.payments.store'), $this->payload('engagement', $engagement, ['client_id' => $client->id]))
            ->assertSessionHasNoErrors();

        $this->assertTrue((bool) $a->fresh()->paid);
        $this->assertTrue((bool) $b->fresh()->paid);
        $this->assertFalse((bool) $cancelled->fresh()->paid);
        $this->assertTrue($engagement->fresh()->paid);
    }

    public function test_a_deposit_is_recorded_without_marking_the_order_paid(): void
    {
        $order = $this->unpaidOrder();

        $this->actingAs($this->makeUser('admin'))
            ->post(route('admin.payments.store'), $this->payload('service-order', $order, ['type' => 'deposit']));

        $this->assertSame(1, Payment::count());
        $this->assertFalse((bool) $order->fresh()->paid);
    }

    public function test_a_pending_payment_marks_nothing_and_confirms_nobody(): void
    {
        $order = $this->unpaidOrder();

        $this->actingAs($this->makeUser('admin'))
            ->post(route('admin.payments.store'), $this->payload('service-order', $order, ['status' => 'pending']));

        $payment = Payment::firstOrFail();

        $this->assertFalse((bool) $order->fresh()->paid);
        $this->assertNull($payment->confirmed_by_user_id);
        $this->assertNull($payment->paid_at);
    }

    public function test_the_retired_payable_types_are_refused(): void
    {
        $order = $this->unpaidOrder();

        $this->actingAs($this->makeUser('admin'))
            ->post(route('admin.payments.store'), $this->payload('branding-order', $order))
            ->assertSessionHasErrors('payable_type');

        $this->assertSame(0, Payment::count());
    }

    public function test_a_payment_cannot_be_recorded_against_another_clients_order(): void
    {
        $order = $this->unpaidOrder();

        $this->actingAs($this->makeUser('admin'))
            ->post(route('admin.payments.store'), $this->payload('service-order', $order, ['client_id' => $this->makeClient()->id]))
            ->assertNotFound();

        $this->assertSame(0, Payment::count());
    }

    public function test_editing_a_pending_payment_to_success_settles_the_order_and_records_who(): void
    {
        $admin = $this->makeUser('admin');
        $order = $this->unpaidOrder();
        $payment = $this->pendingPayment($order);

        $this->actingAs($admin)
            ->patch(route('admin.payments.update', $payment), ['status' => 'success'])
            ->assertSessionHasNoErrors();

        $this->assertTrue((bool) $order->fresh()->paid);
        $this->assertSame($admin->id, $payment->fresh()->confirmed_by_user_id);
    }

    public function test_a_successful_payment_cannot_be_set_back_to_pending(): void
    {
        $admin = $this->makeUser('admin');
        $order = $this->unpaidOrder();
        $payment = $this->pendingPayment($order);

        $this->actingAs($admin)->patch(route('admin.payments.update', $payment), ['status' => 'success']);

        $this->actingAs($admin)
            ->patch(route('admin.payments.update', $payment), ['status' => 'pending'])
            ->assertSessionHasErrors('payment');

        $this->assertSame('success', $payment->fresh()->status);
        $this->assertTrue((bool) $order->fresh()->paid);
    }

    public function test_a_successful_payment_can_be_marked_refunded(): void
    {
        $admin = $this->makeUser('admin');
        $payment = $this->pendingPayment($this->unpaidOrder());

        $this->actingAs($admin)->patch(route('admin.payments.update', $payment), ['status' => 'success']);
        $this->actingAs($admin)
            ->patch(route('admin.payments.update', $payment), ['status' => 'refunded'])
            ->assertSessionHasNoErrors();

        $this->assertSame('refunded', $payment->fresh()->status);
    }

    public function test_staff_can_record_a_payment_too(): void
    {
        $this->seed(ModuleSeeder::class);
        $order = $this->unpaidOrder();

        $this->actingAs($this->makeUser('staff'))
            ->post(route('admin.payments.store'), $this->payload('service-order', $order))
            ->assertSessionHasNoErrors();

        $this->assertTrue((bool) $order->fresh()->paid);
    }

    public function test_a_client_cannot_reach_these_routes(): void
    {
        $order = $this->unpaidOrder();

        $this->actingAs($order->client->user)
            ->post(route('admin.payments.store'), $this->payload('service-order', $order))
            ->assertForbidden();
    }

    private function payload(string $type, Model $payable, array $overrides = []): array
    {
        return array_merge([
            'client_id' => $payable->client_id,
            'payable_type' => $type,
            'payable_id' => $payable->id,
            'amount' => 5000,
            'type' => 'full',
            'provider' => 'bank_transfer',
            'status' => 'success',
        ], $overrides);
    }

    private function pendingPayment(Model $order): Payment
    {
        return Model::unguarded(fn () => Payment::create([
            'client_id' => $order->client_id,
            'payable_type' => $order::class,
            'payable_id' => $order->id,
            'amount' => 5000,
            'type' => 'full',
            'provider' => 'bank_transfer',
            'status' => 'pending',
            'transaction_ref' => 'MANUAL_' . $this->next(),
        ]));
    }
}
