<?php

namespace App\Support;

use App\Models\Engagement;
use Illuminate\Database\Eloquent\Model;

/**
 * Single source of truth for "what can the client do about paying for
 * this order right now" — used by the My Orders list and both order view
 * pages to decide which controls to draw, AND by the payment endpoints
 * to decide what to refuse, so the UI never offers a button the server
 * would reject.
 *
 * Works on any Payment::PAYABLE_TYPES model (ServiceOrder or Engagement).
 */
class OrderPaymentState
{
    public const PAID = 'paid';
    /** The payment that settled this order was refunded — nothing left to pay. */
    public const REFUNDED = 'refunded';
    public const CANCELLED = 'cancelled';
    public const AWAITING_QUOTE = 'awaiting_quote';
    /** A bank-transfer reference was submitted; staff haven't confirmed it yet. */
    public const AWAITING_CONFIRMATION = 'awaiting_confirmation';
    /** A card (Paystack) checkout was started but never completed. Safe to restart. */
    public const PROCESSING = 'processing';
    public const PAYABLE = 'payable';

    /**
     * `charges` is what will actually be asked (price + VAT [+ gateway fee on
     * card]); null while the order has no price. `amount` stays the order's own
     * price.
     *
     * @return array{state: string, can_pay: bool, amount: mixed, charges: ?array, last_failed: bool, bank: ?array}
     */
    public static function for(Model $payable): array
    {
        $payable->loadMissing('payments');

        if ($payable instanceof Engagement) {
            $payable->loadMissing('serviceOrders');
        }

        $payments = $payable->payments->sortByDesc('id')->values();

        $state = match (true) {
            (bool) $payable->paid => self::PAID,
            (bool) $payable->refunded => self::REFUNDED,
            $payable->status === 'cancelled' => self::CANCELLED,
            self::awaitingQuote($payable) => self::AWAITING_QUOTE,
            $payments->contains(fn ($p) => $p->status === 'pending' && $p->provider !== 'paystack') => self::AWAITING_CONFIRMATION,
            $payments->contains(fn ($p) => $p->status === 'pending') => self::PROCESSING,
            default => self::PAYABLE,
        };

        return [
            'state' => $state,
            'can_pay' => in_array($state, [self::PAYABLE, self::PROCESSING], true),
            'amount' => $payable->amount,
            'charges' => $payable->amount !== null && (float) $payable->amount > 0
                ? ['card' => PaymentCharges::forCard($payable->amount), 'transfer' => PaymentCharges::forTransfer($payable->amount)]
                : null,
            'last_failed' => $state === self::PAYABLE && $payments->first()?->status === 'failed',
            'bank' => self::bankDetails(),
        ];
    }

    /**
     * Why a payment attempt must be refused, or null if it may proceed.
     * PROCESSING is deliberately NOT a block — an abandoned card checkout
     * has to be restartable (InitializesPaystackPayment settles the old
     * attempt first).
     */
    public static function blockReason(Model $payable): ?string
    {
        return match (self::for($payable)['state']) {
            self::PAID => 'This order is already paid.',
            self::REFUNDED => 'This order was refunded, so it can no longer be paid.',
            self::CANCELLED => 'This order was cancelled, so it can no longer be paid.',
            self::AWAITING_QUOTE => 'This order is still awaiting a quote — you can pay once the price is confirmed.',
            self::AWAITING_CONFIRMATION => 'A payment for this order is already pending review.',
            default => null,
        };
    }

    /**
     * Company bank account for manual transfers, from config/company.php.
     * Null unless all three fields are set, so the portal never tells a
     * client to "transfer to" an account nobody has filled in.
     */
    public static function bankDetails(): ?array
    {
        $bank = config('company.bank', []);

        if (empty($bank['name']) || empty($bank['account_name']) || empty($bank['account_number'])) {
            return null;
        }

        return [
            'name' => $bank['name'],
            'account_name' => $bank['account_name'],
            'account_number' => $bank['account_number'],
        ];
    }

    /**
     * An order with no price yet can't be charged. For an Engagement,
     * paying the sum while one bundled service is still unpriced would
     * mark that service paid too (Payment::markSuccessful() flags every
     * non-cancelled ServiceOrder), so any unpriced active filing blocks it.
     */
    protected static function awaitingQuote(Model $payable): bool
    {
        if ($payable instanceof Engagement) {
            return $payable->serviceOrders
                ->where('status', '!=', 'cancelled')
                ->contains(fn ($order) => $order->amount === null);
        }

        return $payable->amount === null;
    }
}
