<?php

namespace App\Observers;

use App\Enums\UserRole;
use App\Models\ServiceOrder;
use App\Models\User;
use App\Notifications\AdvisorAssignedNotification;
use App\Notifications\DocumentsRequestedNotification;
use App\Notifications\ServiceOrderStatusChangedNotification;
use App\Notifications\ServiceOrderUnpaidNotification;
use App\Observers\Concerns\NotifiesAdvisor;
use App\Support\CaseActivityLog;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Notification;

/**
 * Notifies admin/staff when a new order is created still awaiting
 * payment — the create-time counterpart to Admin\DashboardController::
 * attention()'s 'unpaid_orders' card. Only fires at creation, not on
 * every subsequent save, and only when it's actually unpaid at that
 * point (an order created directly as 'completed', e.g. a seeder/manual
 * admin entry, has nothing to chase and shouldn't notify anyone).
 * PaystackPaymentController/PaystackWebhookController flip `paid` (and
 * advance `status`) once payment lands — see Payment::markSuccessful()
 * — so this notification is naturally one-shot per order: it fires
 * once while unpaid, and there's no "still unpaid" follow-up here (that
 * would need a scheduled digest, not a model event).
 */
class ServiceOrderObserver
{
    use NotifiesAdvisor;

    public function created(ServiceOrder $order): void
    {
        CaseActivityLog::orderCreated($order);

        $this->notifyAssignedAdvisor($order);

        if ($order->paid || in_array($order->status, ['cancelled', 'completed'], true)) {
            return;
        }

        $reviewers = User::whereIn('role', [UserRole::Admin->value, UserRole::Staff->value])->get();

        Notification::send($reviewers, new ServiceOrderUnpaidNotification($order));
    }

    public function updated(ServiceOrder $order): void
    {
        CaseActivityLog::orderUpdated($order);

        if ($order->wasChanged('advisor_id')) {
            $this->notifyAssignedAdvisor($order);
        }

        if ($order->wasChanged('status')) {
            $this->notifyStatusChange($order);
        }

        if ($order->wasChanged('details')) {
            $this->notifyDocumentsRequired($order);
        }
    }

    /**
     * The advisor raised how many documents a filing needs — tell the
     * client, who otherwise only finds out by opening the order. Only an
     * increase on an order they can still edit is actionable, and edits in
     * quick succession (typing 3, then 4, then 5) collapse to one message.
     */
    private function notifyDocumentsRequired(ServiceOrder $order): void
    {
        $before = (int) (((array) $order->getOriginal('details'))['documents_required'] ?? 0);
        $after = (int) (((array) $order->details)['documents_required'] ?? 0);

        if ($after <= $before || ! $order->isClientEditable()) {
            return;
        }

        $order->loadMissing(['client.user', 'service']);
        $clientUser = $order->client?->user;

        if (! $clientUser || ! Cache::add("documents-required-notify:{$order->id}", true, now()->addMinutes(10))) {
            return;
        }

        $clientUser->notify(new DocumentsRequestedNotification(
            $order,
            sprintf(
                'Your advisor now needs %d document%s for your %s (%s).',
                $after,
                $after === 1 ? '' : 's',
                $order->service?->name ?? 'order',
                $order->reference
            )
        ));
    }

    /**
     * Tells the client — and the advisor, unless they made the change —
     * that a filing moved. Before this the client heard nothing when work
     * started or finished: the status-change notification only existed on
     * the old per-service observers.
     *
     * Skipped for the client when the move is just payment landing
     * (pending_payment -> in_progress with the order now paid): they've
     * just been sent PaymentConfirmedNotification, a second "in progress"
     * message about the same event is noise. The advisor still hears it —
     * "paid, you can start" is useful to them. A refund-driven cancellation
     * is skipped for the client the same way (they get the refund notice).
     */
    private function notifyStatusChange(ServiceOrder $order): void
    {
        $previous = (string) $order->getOriginal('status');
        $order->loadMissing(['service', 'client.user', 'advisor.user']);

        $paymentDriven = $previous === 'pending_payment' && $order->status === 'in_progress' && $order->paid;

        // Same for a refund: the cancellation is Payment::refund() closing the
        // order, and the client is sent PaymentRefundedNotification for it.
        $refundDriven = $order->status === 'cancelled' && $order->wasChanged('refunded_at') && $order->refunded_at !== null;

        if (! $paymentDriven && ! $refundDriven && ($clientUser = $order->client?->user)) {
            $clientUser->notify(new ServiceOrderStatusChangedNotification(
                $order, $previous, 'client', $this->firstInBurst('client', $order)
            ));
        }

        $this->notifyAdvisor($order->advisor_id, new ServiceOrderStatusChangedNotification(
            $order, $previous, 'advisor', $this->firstInBurst('advisor', $order)
        ));
    }

    /**
     * True for the first status change on a case (or standalone order) to a
     * given status within two minutes — only that one sends an email. Closing
     * or paying a six-filing package then sends one email per recipient while
     * every filing still gets its own in-app entry.
     */
    private function firstInBurst(string $audience, ServiceOrder $order): bool
    {
        $key = sprintf(
            'order-status-mail:%s:%s:%d:%s',
            $audience,
            $order->engagement_id ? 'engagement' : 'order',
            $order->engagement_id ?: $order->id,
            $order->status
        );

        return Cache::add($key, true, now()->addMinutes(2));
    }

    /**
     * Tells the advisor a filing was handed to them — but only when it isn't
     * already covered by the case they own: a filing synced onto the case's
     * own advisor is part of the case notification (EngagementObserver), so
     * it stays quiet. A standalone order, or a filing given to a different
     * advisor than the case owner (a "partial" advisor), notifies.
     */
    private function notifyAssignedAdvisor(ServiceOrder $order): void
    {
        if (! $order->advisor_id) {
            return;
        }

        if ($order->engagement_id && (int) $order->engagement?->advisor_id === (int) $order->advisor_id) {
            return;
        }

        $this->notifyAdvisor($order->advisor_id, new AdvisorAssignedNotification($order));
    }
}
