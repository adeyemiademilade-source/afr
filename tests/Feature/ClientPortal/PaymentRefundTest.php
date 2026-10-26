<?php

namespace Tests\Feature\ClientPortal;

use App\Models\Payment;
use App\Support\OrderPaymentState;
use Database\Seeders\ModuleSeeder;
use Illuminate\Database\Eloquent\Model;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Feature\AdvisorPortal\AdvisorPortalTestCase;

/**
 * Refunding a successful payment (Admin\PaymentController::refund() /
 * Payment::refund()): the payment reads "refunded", and so does the order it
 * paid — everywhere the order's payment is labelled.
 */
class PaymentRefundTest extends AdvisorPortalTestCase
{
    public function test_refunding_marks_the_payment_and_records_who_when_and_why(): void
    {
        $admin = $this->makeUser('admin');
        $payment = $this->successfulPayment($this->unpaidOrder());

        $this->actingAs($admin)
            ->patch(route('admin.payments.refund', $payment), ['reason' => 'Service not delivered'])
            ->assertSessionHasNoErrors();

        $payment->refresh();

        $this->assertSame('refunded', $payment->status);
        $this->assertNotNull($payment->refunded_at);
        $this->assertSame($admin->id, $payment->refunded_by_user_id);
        $this->assertSame('Service not delivered', $payment->refund_reason);
    }

    public function test_the_order_it_paid_reads_refunded_not_paid_or_unpaid(): void
    {
        $order = $this->unpaidOrder();
        $payment = $this->successfulPayment($order);

        $this->actingAs($this->makeUser('admin'))->patch(route('admin.payments.refund', $payment));

        $order->refresh();

        $this->assertFalse((bool) $order->paid);
        $this->assertTrue($order->refunded);
        $this->assertSame(OrderPaymentState::REFUNDED, OrderPaymentState::for($order)['state']);
        $this->assertFalse(OrderPaymentState::for($order)['can_pay']);
    }

    public function test_a_refunded_order_cannot_be_paid_again_from_the_portal(): void
    {
        $order = $this->unpaidOrder();
        $payment = $this->successfulPayment($order);
        $this->actingAs($this->makeUser('admin'))->patch(route('admin.payments.refund', $payment));

        $this->actingAs($order->client->user)
            ->post(route('portal.payments.store', ['service-order', $order->id]), ['transaction_ref' => 'AGAIN'])
            ->assertSessionHasErrors();

        $this->assertSame(1, Payment::count());
    }

    public function test_my_orders_labels_a_refunded_order_refunded(): void
    {
        $order = $this->unpaidOrder();
        $payment = $this->successfulPayment($order);
        $this->actingAs($this->makeUser('admin'))->patch(route('admin.payments.refund', $payment));

        $this->actingAs($order->client->user)
            ->get(route('portal.services.index'))
            ->assertInertia(fn (Assert $page) => $page
                ->where('orders.data.0.refunded', true)
                ->where('orders.data.0.paid', false)
                ->where('orders.data.0.payment.state', 'refunded')
                ->where('orders.data.0.payment.can_pay', false));
    }

    public function test_every_live_order_in_an_engagement_reads_refunded(): void
    {
        $client = $this->makeClient();
        $engagement = $this->makeEngagement($client);
        $a = $this->unpaidOrder(['engagement' => $engagement]);
        $b = $this->unpaidOrder(['engagement' => $engagement]);
        $cancelled = $this->unpaidOrder(['engagement' => $engagement, 'status' => 'cancelled']);
        $payment = $this->successfulPayment($engagement, $client->id);

        $this->actingAs($this->makeUser('admin'))->patch(route('admin.payments.refund', $payment));

        $this->assertTrue($a->fresh()->refunded);
        $this->assertTrue($b->fresh()->refunded);
        $this->assertFalse($cancelled->fresh()->refunded);
        $this->assertTrue($engagement->fresh()->refunded);
        $this->assertFalse($engagement->fresh()->paid);
    }

    public function test_a_deposit_refund_leaves_the_order_paid(): void
    {
        $order = $this->unpaidOrder();
        $deposit = $this->successfulPayment($order, null, 'deposit');
        $order->forceFill(['paid' => true])->save();

        $this->actingAs($this->makeUser('admin'))->patch(route('admin.payments.refund', $deposit));

        $this->assertSame('refunded', $deposit->fresh()->status);
        $this->assertTrue((bool) $order->fresh()->paid);
        $this->assertFalse($order->fresh()->refunded);
    }

    public function test_the_order_stays_paid_while_another_full_payment_still_covers_it(): void
    {
        $order = $this->unpaidOrder();
        $first = $this->successfulPayment($order);
        $this->successfulPayment($order);
        $order->forceFill(['paid' => true])->save();

        $this->actingAs($this->makeUser('admin'))->patch(route('admin.payments.refund', $first));

        $this->assertTrue((bool) $order->fresh()->paid);
        $this->assertFalse($order->fresh()->refunded);
    }

    public function test_only_a_successful_payment_can_be_refunded(): void
    {
        $admin = $this->makeUser('admin');
        $payment = $this->successfulPayment($this->unpaidOrder());
        $payment->update(['status' => 'pending']);

        $this->actingAs($admin)
            ->patch(route('admin.payments.refund', $payment))
            ->assertSessionHasErrors('payment');

        $this->assertSame('pending', $payment->fresh()->status);
    }

    public function test_a_refunded_payment_cannot_be_refunded_twice_or_revived(): void
    {
        $admin = $this->makeUser('admin');
        $payment = $this->successfulPayment($this->unpaidOrder());
        $this->actingAs($admin)->patch(route('admin.payments.refund', $payment));

        $this->actingAs($admin)
            ->patch(route('admin.payments.refund', $payment))
            ->assertSessionHasErrors('payment');

        $this->actingAs($admin)
            ->patch(route('admin.payments.update', $payment), ['status' => 'success'])
            ->assertSessionHasErrors('payment');

        $this->assertSame('refunded', $payment->fresh()->status);
    }

    public function test_choosing_refunded_in_the_edit_form_goes_through_the_refund(): void
    {
        $order = $this->unpaidOrder();
        $payment = $this->successfulPayment($order);

        $this->actingAs($this->makeUser('admin'))
            ->patch(route('admin.payments.update', $payment), ['status' => 'refunded'])
            ->assertSessionHasNoErrors();

        $this->assertTrue($order->fresh()->refunded);
        $this->assertNotNull($payment->fresh()->refunded_at);
    }

    public function test_a_payment_cannot_be_recorded_as_already_refunded(): void
    {
        $order = $this->unpaidOrder();

        $this->actingAs($this->makeUser('admin'))
            ->post(route('admin.payments.store'), [
                'client_id' => $order->client_id,
                'payable_type' => 'service-order',
                'payable_id' => $order->id,
                'amount' => 5000,
                'type' => 'full',
                'provider' => 'bank_transfer',
                'status' => 'refunded',
            ])
            ->assertSessionHasErrors('status');
    }

    public function test_paying_again_after_a_refund_clears_the_refunded_mark(): void
    {
        $order = $this->unpaidOrder();
        $payment = $this->successfulPayment($order);
        $this->actingAs($this->makeUser('admin'))->patch(route('admin.payments.refund', $payment));

        $again = $this->successfulPayment($order, null, 'full', 'pending');
        $this->actingAs($this->makeUser('admin'))->patch(route('admin.payments.confirm', $again));

        $order->refresh();

        $this->assertTrue((bool) $order->paid);
        $this->assertFalse($order->refunded);
    }

    public function test_staff_can_refund_and_a_client_cannot(): void
    {
        $this->seed(ModuleSeeder::class);
        $order = $this->unpaidOrder();
        $payment = $this->successfulPayment($order);

        $this->actingAs($order->client->user)
            ->patch(route('admin.payments.refund', $payment))
            ->assertForbidden();

        $this->actingAs($this->makeUser('staff'))
            ->patch(route('admin.payments.refund', $payment))
            ->assertSessionHasNoErrors();

        $this->assertSame('refunded', $payment->fresh()->status);
    }

    public function test_the_payments_list_shows_who_refunded_and_why(): void
    {
        $admin = $this->makeUser('admin');
        $payment = $this->successfulPayment($this->unpaidOrder());
        $this->actingAs($admin)->patch(route('admin.payments.refund', $payment), ['reason' => 'Duplicate charge']);

        $this->actingAs($admin)
            ->get(route('admin.payments.index'))
            ->assertInertia(fn (Assert $page) => $page
                ->where('payments.data.0.status', 'refunded')
                ->where('payments.data.0.refunded_by_user.id', $admin->id)
                ->where('payments.data.0.refund_reason', 'Duplicate charge'));
    }

    private function successfulPayment(Model $payable, ?int $clientId = null, string $type = 'full', string $status = 'success'): Payment
    {
        return Model::unguarded(fn () => Payment::create([
            'client_id' => $clientId ?? $payable->client_id,
            'payable_type' => $payable::class,
            'payable_id' => $payable->id,
            'amount' => 5000,
            'type' => $type,
            'provider' => 'bank_transfer',
            'status' => $status,
            'paid_at' => $status === 'success' ? now() : null,
            'transaction_ref' => 'MANUAL_' . $this->next(),
        ]));
    }
}
