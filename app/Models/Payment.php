<?php

namespace App\Models;

use App\Models\Concerns\HasReference;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use App\Models\ServiceOrder;
use App\Notifications\PaymentRefundedNotification;

class Payment extends Model
{
    use \App\Models\Concerns\FlagsAttention;

    use HasFactory, HasReference, SoftDeletes;

    protected $fillable = [
        'reference', 'transaction_ref', 'client_id', 'payable_type', 'payable_id',
        'amount', 'subtotal', 'vat_rate', 'vat_amount', 'gateway_fee',
        'type', 'provider', 'status', 'meta',
        'confirmed_by', 'confirmed_by_user_id', 'confirmed_at', 'paid_at',
        'refunded_at', 'refunded_by_user_id', 'refund_reason',
    ];

    protected $casts = [
        'amount' => 'decimal:2',
        'subtotal' => 'decimal:2',
        'vat_rate' => 'decimal:2',
        'vat_amount' => 'decimal:2',
        'gateway_fee' => 'decimal:2',
        'meta' => 'array',
        'confirmed_at' => 'datetime',
        'paid_at' => 'datetime',
        'refunded_at' => 'datetime',
    ];

    protected static function referencePrefix(): string
    {
        return 'PAY';
    }

    /**
     * Columns recording how a charged total splits into the order's price, VAT
     * and the passed-on gateway fee — see App\Support\PaymentCharges. `amount`
     * is the total.
     *
     * @param  array{subtotal: float, vat_rate: float, vat: float, fee: float, total: float}  $charges
     * @return array<string, float>
     */
    public static function chargeColumns(array $charges): array
    {
        return [
            'amount' => $charges['total'],
            'subtotal' => $charges['subtotal'],
            'vat_rate' => $charges['vat_rate'],
            'vat_amount' => $charges['vat'],
            'gateway_fee' => $charges['fee'],
        ];
    }

    /**
     * Revenue from successful payments, WITHOUT the VAT and gateway fee that
     * were collected on top of the price. Older payments and ones recorded by
     * hand have no breakdown, so their whole amount counts.
     */
    public static function netRevenue(): float
    {
        return (float) static::query()
            ->where('status', 'success')
            ->selectRaw('COALESCE(SUM(COALESCE(subtotal, amount)), 0) as total')
            ->value('total');
    }

    /**
     * Whitelist of what a payment can be made against — same pattern as
     * JobAssignmentController::ASSIGNABLE_TYPES. Never resolve payable_type
     * from raw request input — only through this map.
     *
     * branding-order / virtual-address-order / digital-marketing-order
     * removed — BrandingOrder, VirtualAddressOrder, DigitalMarketingOrder
     * were retired into ServiceOrder (see the service-order unification
     * design doc). No live rows existed under the old aliases (pre-launch),
     * so no historical payments need to keep resolving through them.
     */
    public const PAYABLE_TYPES = [
        'engagement' => Engagement::class,
        'service-order' => ServiceOrder::class,
    ];

    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }

    public function payable(): MorphTo
    {
        return $this->morphTo();
    }

    public function confirmedBy(): BelongsTo
    {
        return $this->belongsTo(Advisor::class, 'confirmed_by');
    }

    /**
     * The admin/staff account that confirmed a manual payment. Admin and
     * staff have no Advisor row, so confirmedBy() is empty for them — this
     * is the record of who actually did it.
     */
    public function confirmedByUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'confirmed_by_user_id');
    }

    /** The admin/staff account that refunded this payment. */
    public function refundedByUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'refunded_by_user_id');
    }

    /**
     * Refund a successful payment: the payment reads "refunded" (with who,
     * when and why), and — if it was the payment that settled the order
     * (a full or balance payment) and no other one still covers it — what
     * it paid for is closed out:
     *   - it goes back to unpaid and is marked refunded, so the order's own
     *     label reads "Refunded" rather than "Unpaid" and it can't simply
     *     be paid again from the portal;
     *   - its status becomes "cancelled", so it drops out of every
     *     open-orders list and nobody keeps working a case that was paid
     *     back. Work already delivered is left "completed" — it still reads
     *     "Refunded", but a finished filing isn't un-finished by a refund.
     * A deposit only records money received, so refunding one leaves the
     * order alone. Paying the order again reopens it (markSuccessful()).
     *
     * The client is told once, with PaymentRefundedNotification, after all
     * of that has committed; ServiceOrderObserver stays quiet about the
     * cancellation so they don't also get a generic "status changed" email.
     */
    public function refund(?int $userId = null, ?string $reason = null): void
    {
        if ($this->status === 'refunded') {
            return;
        }

        DB::transaction(function () use ($userId, $reason) {
            $this->update([
                'status' => 'refunded',
                'refunded_at' => now(),
                'refunded_by_user_id' => $userId,
                'refund_reason' => $reason !== null && trim($reason) !== '' ? trim($reason) : null,
            ]);

            if (! in_array($this->type, ['full', 'balance'], true)) {
                return;
            }

            $payable = $this->payable;

            if ($payable === null) {
                return;
            }

            // Another settled payment still covers the order — leave it alone.
            $stillCovered = $payable->payments()
                ->where('status', 'success')
                ->whereIn('type', ['full', 'balance'])
                ->exists();

            if ($stillCovered) {
                return;
            }

            $orders = $payable instanceof Engagement
                ? $payable->serviceOrders()->where('status', '!=', 'cancelled')->get()
                : collect([$payable]);

            $orders->each(function (ServiceOrder $order) {
                $attributes = ['paid' => false, 'refunded_at' => now()];

                if ($order->status !== 'completed') {
                    $attributes['status'] = 'cancelled';
                }

                $order->update($attributes);
            });
        });

        // After the commit, so the message reads the order as it now is.
        $this->client?->user?->notify(new PaymentRefundedNotification($this));
    }

    /**
     * Human-readable description of what this payment was for, used on
     * the invoice PDF. Falls back to the bare reference if the payable
     * record was deleted/missing.
     */
    public function payableLabel(): string
    {
        if (! $this->payable) {
            return 'N/A';
        }
        
        $moduleLabel = match ($this->payable_type) {
            Engagement::class => $this->payable->package_id === null ? 'Service Bundle' : 'Business Registration',
            ServiceOrder::class => 'Service Order',
            default => 'Order',
        };

        return "{$moduleLabel} ({$this->payable->reference})";
    }

    /**
     * Line items for the invoice PDF. An Engagement payment is itemised
     * per (non-cancelled) service order, but only when those lines add up
     * to exactly what was charged — otherwise (e.g. an add-on payment that
     * differs from the roll-up) we fall back to one honest line for the
     * full payment amount rather than print figures that don't reconcile.
     *
     * @return array<int, array{name: string, detail: ?string, qty: int, price: float}>
     */
    public function invoiceLines(): array
    {
        // A bundle edited after this payment keeps the itemisation it was paid
        // against (saved by ClientBillingController::updateBundle).
        $snapshot = $this->meta['invoice_lines'] ?? null;

        if (is_array($snapshot) && $snapshot !== []) {
            return $snapshot;
        }

        $single = [[
            'name' => $this->payableLabel(),
            'detail' => null,
            'qty' => 1,
            'price' => (float) $this->amount,
        ]];

        $payable = $this->payable;

        if ($payable instanceof Engagement) {
            $orders = $payable->serviceOrders()->with('service')
                ->where('status', '!=', 'cancelled')->get();

            if ($orders->isNotEmpty() && round((float) $orders->sum('amount'), 2) === round((float) ($this->subtotal ?? $this->amount), 2)) {
                return $orders->map(fn (ServiceOrder $o) => [
                    'name' => $o->service?->name ?? 'Service',
                    'detail' => $o->reference,
                    'qty' => 1,
                    'price' => (float) $o->amount,
                ])->all();
            }

            return $single;
        }

        if ($payable instanceof ServiceOrder) {
            $payable->loadMissing('service');
            $single[0]['name'] = $payable->service?->name ?? 'Service Order';
            $single[0]['detail'] = $payable->reference;
        }

        return $single;
    }

    /** Every Paystack charge here is initialised in naira. */
    public const GATEWAY_CURRENCY = 'NGN';

    /**
     * Why Paystack's verify/webhook data does NOT match this payment, or
     * null when it does. Paystack reports the amount in kobo and the
     * currency it actually charged; a "success" status alone is not enough
     * to mark an order paid.
     *
     * @param  array<string, mixed>  $data  Paystack's `data` object
     */
    public function gatewayMismatch(array $data): ?string
    {
        $expectedKobo = (int) round((float) $this->amount * 100);

        if (! isset($data['amount']) || (int) $data['amount'] !== $expectedKobo) {
            return 'amount mismatch: Paystack reported ' . ($data['amount'] ?? 'none') . " kobo, expected {$expectedKobo}";
        }

        $currency = strtoupper((string) ($data['currency'] ?? ''));

        if ($currency !== self::GATEWAY_CURRENCY) {
            return 'currency mismatch: Paystack reported ' . ($currency !== '' ? $currency : 'none') . ', expected ' . self::GATEWAY_CURRENCY;
        }

        return null;
    }

    /**
     * Mark this payment successful from a Paystack verify/webhook `data`
     * object — but only if its amount and currency match what we asked
     * Paystack to charge. On a mismatch nothing is marked paid: the
     * payment stays as it was, the discrepancy is logged and stored in
     * meta.gateway_mismatch for staff to review, and false is returned.
     * The callback, the webhook and the re-verify loop all go through
     * here so they can't drift apart.
     *
     * @param  array<string, mixed>  $data
     */
    public function markSuccessfulFromGateway(array $data): bool
    {
        if ($reason = $this->gatewayMismatch($data)) {
            Log::error('Paystack payment not marked successful: ' . $reason, [
                'payment_id' => $this->id,
                'transaction_ref' => $this->transaction_ref,
            ]);

            $this->update(['meta' => array_merge($this->meta ?? [], [
                'gateway_mismatch' => [
                    'reason' => $reason,
                    'gateway_amount' => $data['amount'] ?? null,
                    'gateway_currency' => $data['currency'] ?? null,
                    'at' => now()->toIso8601String(),
                ],
            ])]);

            return false;
        }

        $this->markSuccessful(['gateway_response' => $data['gateway_response'] ?? null]);

        return true;
    }

    /**
     * Marks this payment successful and reflects that onto whatever it
     * paid for. Called from both PaystackPaymentController::callback()
     * (the browser return trip) and PaystackWebhookController::handle()
     * (Paystack's server-to-server confirmation) — centralized here so
     * the two entry points can't drift out of sync on what "paid"
     * actually updates, which is exactly how this went wrong before:
     * both call sites used to do `$payment->payable?->update(['paid' =>
     * true])` directly and nothing else.
     *
     * That direct update was two bugs in one:
     *   1. It never touched `status`, so a paid order stayed showing
     *      'pending_payment' everywhere in the client portal even once
     *      genuinely paid — status and paid are independent columns on
     *      ServiceOrder, and only status drives what the portal displays.
     *   2. For an Engagement specifically, it was a complete no-op:
     *      Engagement no longer has real amount/paid/status columns at
     *      all (see Engagement's own doc comment) — they're computed by
     *      rolling up its serviceOrders — so `paid` isn't even in
     *      Engagement::$fillable, and mass-assigning it there is
     *      silently discarded, the same trap GoogleAuthController's
     *      email_verified_at hit. Paying an Engagement's invoice has to
     *      mean marking every one of its (non-cancelled) serviceOrders
     *      paid individually — that's the only place "paid" and
     *      "status" genuinely live.
     *
     * Idempotent — safe if both the callback and the webhook fire for
     * the same payment; each caller already guards on
     * `$payment->status !== 'success'` before calling this, but calling
     * it twice wouldn't corrupt anything either.
     */
    public function markSuccessful(array $gatewayMeta = []): void
    {
        $this->update([
            'status' => 'success',
            'paid_at' => now(),
            'meta' => array_merge($this->meta ?? [], $gatewayMeta),
        ]);

        $payable = $this->payable;

        if ($payable === null) {
            return;
        }

        if ($payable instanceof Engagement) {
            // An add-on payment (see Client\CartController::storeIntake())
            // creates the extra ServiceOrders here, on success only, so an
            // abandoned checkout never leaves unpaid orders hanging off an
            // otherwise-paid Engagement. They're created before the loop
            // below so that loop marks them paid/in_progress like the rest.
            $this->applyAddons($payable);

            // A refunded order was cancelled by Payment::refund(); a new
            // payment on it reopens it. One the client cancelled themselves
            // (no refunded_at) stays cancelled.
            $payable->serviceOrders()
                ->where(fn ($q) => $q->where('status', '!=', 'cancelled')->orWhereNotNull('refunded_at'))
                ->get()
                ->each(function (ServiceOrder $order) {
                    $attributes = ['paid' => true, 'refunded_at' => null];
                    if (in_array($order->status, ['pending_payment', 'cancelled'], true)) {
                        $attributes['status'] = 'in_progress';
                    }
                    $order->update($attributes);
                });

            // An engagement raised from a quote invoice (Client\QuoteInvoice
            // Controller::pay()): settle the invoice and its quote request.
            // Idempotent, so the callback and webhook can both land here.
            QuoteInvoice::where('engagement_id', $payable->id)->get()->each->markPaid();

            return;
        }

        $attributes = ['paid' => true, 'refunded_at' => null];
        // pending_payment starts work; a refunded (cancelled) order is reopened.
        if ($payable->status === 'pending_payment' || ($payable->status === 'cancelled' && $payable->refunded_at !== null)) {
            $attributes['status'] = 'in_progress';
        }
        $payable->update($attributes);
    }

    /**
     * Creates one ServiceOrder per service id in meta.addon_service_ids, at
     * the price snapshotted in meta.addon_prices when checkout started (so
     * the order amount always equals what was charged). Idempotent — the
     * Paystack callback and webhook can both land here for one payment —
     * via meta.addons_applied, checked again under a row lock.
     */
    protected function applyAddons(Engagement $engagement): void
    {
        $ids = $this->meta['addon_service_ids'] ?? [];

        if (empty($ids) || ! empty($this->meta['addons_applied'])) {
            return;
        }

        DB::transaction(function () use ($engagement, $ids) {
            $fresh = static::query()->lockForUpdate()->find($this->id);

            if (! $fresh || ! empty($fresh->meta['addons_applied'])) {
                return;
            }

            $prices = $fresh->meta['addon_prices'] ?? [];

            foreach (Service::whereIn('id', $ids)->get() as $service) {
                ServiceOrder::create([
                    'client_id' => $engagement->client_id,
                    'engagement_id' => $engagement->id,
                    'service_id' => $service->id,
                    'status' => 'pending_payment',
                    'amount' => $prices[$service->id] ?? $service->price,
                    'paid' => false,
                    'details' => ['documents_required' => 0, 'addon' => true],
                ]);
            }

            $fresh->update(['meta' => array_merge($fresh->meta ?? [], ['addons_applied' => true])]);
            $this->meta = $fresh->meta;
        });
    }

    /** Staff "needs attention" rule — see FlagsAttention. */
    public function attentionReason(): ?string
    {
        return ($this->attributes['status'] ?? null) === 'pending' && ($this->attributes['provider'] ?? 'paystack') !== 'paystack'
            ? 'Bank transfer awaiting confirmation'
            : null;
    }

    public function scopeNeedsAttention($query)
    {
        return $query->where('status', 'pending')->where('provider', '!=', 'paystack');
    }
}
