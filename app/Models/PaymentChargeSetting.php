<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Cache;

/**
 * The single row of admin-editable payment charges: the VAT percentage and the
 * payment gateway (Paystack) fee policy. See App\Support\PaymentCharges for how
 * they turn into the amount a customer is asked to pay.
 */
class PaymentChargeSetting extends Model
{
    private const CACHE_KEY = 'payment_charge_settings';

    /** Container key for the per-request copy (so a page of orders reads the row once, not per order). */
    private const INSTANCE_KEY = 'payment_charge_settings.instance';

    protected $fillable = [
        'vat_enabled', 'vat_rate', 'vat_label',
        'pass_gateway_fee', 'fee_percent', 'fee_flat', 'fee_flat_waived_below', 'fee_cap',
    ];

    protected $casts = [
        'vat_enabled' => 'boolean',
        'vat_rate' => 'decimal:2',
        'pass_gateway_fee' => 'boolean',
        'fee_percent' => 'decimal:2',
        'fee_flat' => 'decimal:2',
        'fee_flat_waived_below' => 'decimal:2',
        'fee_cap' => 'decimal:2',
    ];

    protected static function booted(): void
    {
        $forget = function () {
            Cache::forget(self::CACHE_KEY);
            app()->forgetInstance(self::INSTANCE_KEY);
        };

        static::saved($forget);
        static::deleted($forget);
    }

    /**
     * The settings row (created with the defaults if missing). Cached, and kept
     * for the rest of the request, because every order's payment state reads it.
     */
    public static function current(): self
    {
        if (app()->bound(self::INSTANCE_KEY)) {
            return app(self::INSTANCE_KEY);
        }

        // Cache plain attributes, not the model: with cache.serializable_classes
        // disabled, a cached object comes back as __PHP_Incomplete_Class.
        $attributes = Cache::remember(
            self::CACHE_KEY,
            now()->addHour(),
            fn () => static::query()->firstOrCreate([])->getAttributes()
        );

        $settings = (new static)->newFromBuilder($attributes);

        app()->instance(self::INSTANCE_KEY, $settings);

        return $settings;
    }

    /** VAT percentage actually applied (0 while VAT is switched off). */
    public function effectiveVatRate(): float
    {
        return $this->vat_enabled ? max(0.0, (float) $this->vat_rate) : 0.0;
    }

    /** What the storefront needs to say about charges, nothing more. */
    public function publicSummary(): array
    {
        return [
            'vat_rate' => $this->effectiveVatRate(),
            'vat_label' => $this->vat_label ?: 'VAT',
            'pass_gateway_fee' => (bool) $this->pass_gateway_fee,
        ];
    }
}
