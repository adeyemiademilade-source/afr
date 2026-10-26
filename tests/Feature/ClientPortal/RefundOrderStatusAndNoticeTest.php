<?php

namespace Tests\Feature\ClientPortal;

use App\Models\Engagement;
use App\Models\Payment;
use App\Notifications\PaymentRefundedNotification;
use App\Notifications\ServiceOrderStatusChangedNotification;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Notification;
use Tests\Feature\AdvisorPortal\AdvisorPortalTestCase;

/**
 * What a refund does to the order's status, and the one notice the client
 * gets (Payment::refund(), ServiceOrderObserver::notifyStatusChange()).
 */
class RefundOrderStatusAndNoticeTest extends AdvisorPortalTestCase
{
    public function test_refunding_cancels_an_in_progress_order_and_marks_it_refunded(): void
    {
        $order = $this->makeOrder(); // paid, in progress
        $payment = $this->successfulPayment($order);

        $this->refund($payment, 'duplicate charge');

        $order->refresh();

        $this->assertSame('cancelled', $order->status);
        $this->assertFalse((bool) $order->paid);
        $this->assertTrue($order->refunded);
    }

    public function test_an_unpaid_looking_order_behind_a_successful_payment_is_closed_too(): void
    {
        $order = $this->unpaidOrder(); // pending_payment
        $payment = $this->successfulPayment($order);

        $this->refund($payment);

        $this->assertSame('cancelled', $order->fresh()->status);
        $this->assertTrue($order->fresh()->refunded);
    }

    public function test_finished_work_stays_completed_but_still_reads_refunded(): void
    {
        $order = $this->makeOrder(['status' => 'completed']);

        $this->refund($this->successfulPayment($order));

        $order->refresh();

        $this->assertSame('completed', $order->status);
        $this->assertTrue($order->refunded);
        $this->assertFalse((bool) $order->paid);
    }

    public function test_refunding_an_engagement_payment_cancels_every_live_order_in_it(): void
    {
        $client = $this->makeClient();
        $engagement = $this->makeEngagement($client);
        $a = $this->makeOrder(['engagement' => $engagement]);
        $b = $this->makeOrder(['engagement' => $engagement]);
        $done = $this->makeOrder(['engagement' => $engagement, 'status' => 'completed']);
        $payment = $this->successfulPayment($engagement, $client->id);

        $this->refund($payment);

        $this->assertSame('cancelled', $a->fresh()->status);
        $this->assertSame('cancelled', $b->fresh()->status);
        $this->assertSame('completed', $done->fresh()->status);

        $engagement = Engagement::find($engagement->id);
        $this->assertTrue($engagement->refunded);
        $this->assertFalse($engagement->paid);
    }

    public function test_a_fully_refunded_engagement_reads_refunded_even_though_every_order_is_cancelled(): void
    {
        $client = $this->makeClient();
        $engagement = $this->makeEngagement($client);
        $this->makeOrder(['engagement' => $engagement]);

        $this->refund($this->successfulPayment($engagement, $client->id));

        $engagement = Engagement::find($engagement->id);

        $this->assertSame('cancelled', $engagement->status);
        $this->assertTrue($engagement->refunded);
    }

    public function test_a_deposit_refund_changes_no_order_status(): void
    {
        $order = $this->makeOrder();

        $this->refund($this->successfulPayment($order, null, 'deposit'));

        $this->assertSame('in_progress', $order->fresh()->status);
        $this->assertTrue((bool) $order->fresh()->paid);
        $this->assertFalse($order->fresh()->refunded);
    }

    public function test_the_client_gets_the_refund_notice_and_not_a_generic_cancellation_one(): void
    {
        $order = $this->makeOrder();
        $payment = $this->successfulPayment($order);
        $clientUser = $order->client->user;

        Notification::fake(); // after the fixtures — building them notifies too

        $this->refund($payment);

        Notification::assertSentToTimes($clientUser, PaymentRefundedNotification::class, 1);
        Notification::assertNotSentTo($clientUser, ServiceOrderStatusChangedNotification::class);
    }

    public function test_a_deposit_refund_is_announced_too(): void
    {
        $order = $this->makeOrder();
        $payment = $this->successfulPayment($order, null, 'deposit');
        $clientUser = $order->client->user;

        Notification::fake();

        $this->refund($payment);

        Notification::assertSentTo($clientUser, PaymentRefundedNotification::class);
    }

    public function test_refunding_twice_notifies_once(): void
    {
        $order = $this->makeOrder();
        $payment = $this->successfulPayment($order);
        $clientUser = $order->client->user;

        Notification::fake();

        $payment->refund();
        $payment->fresh()->refund();

        Notification::assertSentToTimes($clientUser, PaymentRefundedNotification::class, 1);
    }

    public function test_the_notice_names_the_payment_and_keeps_the_internal_reason_out(): void
    {
        $order = $this->makeOrder();
        $payment = $this->successfulPayment($order);
        $payment->refund(null, 'chargeback risk flagged by finance');

        $mail = (new PaymentRefundedNotification($payment->fresh()))->toMail($order->client->user);

        $this->assertStringContainsString($payment->reference, $mail->subject);
        $this->assertSame(route('portal.services.index'), $mail->actionUrl);
        $this->assertStringNotContainsString('chargeback', implode(' ', $mail->introLines));
        $this->assertSame('payment_refunded', (new PaymentRefundedNotification($payment))->toArray($order->client->user)['type']);
    }

    public function test_paying_again_reopens_a_refunded_order(): void
    {
        $admin = $this->makeUser('admin');
        $order = $this->makeOrder();
        $this->refund($this->successfulPayment($order));

        $again = $this->successfulPayment($order, null, 'full', 'pending');
        $this->actingAs($admin)->patch(route('admin.payments.confirm', $again));

        $order->refresh();

        $this->assertSame('in_progress', $order->status);
        $this->assertTrue((bool) $order->paid);
        $this->assertFalse($order->refunded);
    }

    public function test_an_order_the_client_cancelled_themselves_is_not_reopened_by_a_payment(): void
    {
        $admin = $this->makeUser('admin');
        $client = $this->makeClient();
        $engagement = $this->makeEngagement($client);
        $live = $this->unpaidOrder(['engagement' => $engagement]);
        $cancelled = $this->unpaidOrder(['engagement' => $engagement, 'status' => 'cancelled']);

        $payment = $this->successfulPayment($engagement, $client->id, 'full', 'pending');
        $this->actingAs($admin)->patch(route('admin.payments.confirm', $payment));

        $this->assertSame('in_progress', $live->fresh()->status);
        $this->assertSame('cancelled', $cancelled->fresh()->status);
    }

    public function test_the_refund_endpoint_ends_with_the_orders_cancelled(): void
    {
        $order = $this->makeOrder();
        $payment = $this->successfulPayment($order);

        $this->actingAs($this->makeUser('admin'))
            ->patch(route('admin.payments.refund', $payment), ['reason' => 'Service not delivered'])
            ->assertSessionHasNoErrors();

        $this->assertSame('cancelled', $order->fresh()->status);
        $this->assertSame('Service not delivered', $payment->fresh()->refund_reason);
    }

    private function refund(Payment $payment, ?string $reason = null): void
    {
        $this->actingAs($this->makeUser('admin'))
            ->patch(route('admin.payments.refund', $payment), array_filter(['reason' => $reason]))
            ->assertSessionHasNoErrors();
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
