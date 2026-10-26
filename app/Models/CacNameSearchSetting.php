<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class CacNameSearchSetting extends Model
{
    protected $fillable = ['driver', 'call_prices', 'kyc_call_prices', 'kyc_wallet_provider', 'low_balance_threshold', 'low_balance_alerted'];

    protected $casts = [
        'call_prices' => 'array',
        'kyc_call_prices' => 'array',
        'low_balance_threshold' => 'decimal:2',
        'low_balance_alerted' => 'array',
    ];

    /** Configured price (₦) of one API call on the given provider, or null when none is set. */
    public function priceFor(?string $driver): ?float
    {
        $price = $this->call_prices[$driver] ?? null;

        return is_numeric($price) ? round((float) $price, 2) : null;
    }

    /** The prepaid wallet BVN / NIN calls draw from (Interswitch unless another is chosen). */
    public function kycWalletProvider(): string
    {
        return in_array($this->kyc_wallet_provider, \App\Support\CacWallets::PROVIDERS, true)
            ? $this->kyc_wallet_provider
            : 'interswitch';
    }

    /** Configured price (₦) of one successful BVN / NIN call, or null when none is set. */
    public function kycPriceFor(string $type): ?float
    {
        $price = $this->kyc_call_prices[$type] ?? null;

        return is_numeric($price) && (float) $price > 0 ? round((float) $price, 2) : null;
    }

    /**
     * Returns the single settings row, creating it with the .env default
     * if it's somehow missing (e.g. a fresh install where the seeded row
     * from the migration got wiped by a db:wipe/fresh without re-seeding).
     */
    public static function current(): self
    {
        return static::query()->firstOrCreate([], [
            'driver' => config('services.cac_name_search.driver', 'prembly'),
        ]);
    }
}