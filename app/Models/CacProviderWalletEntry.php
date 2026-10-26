<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A top-up (or signed correction) on a name-search provider's prepaid wallet.
 * Not a separate expense: what each API call costs is already booked through
 * cac_name_searches.cost, so counting the top-up too would double-count.
 */
class CacProviderWalletEntry extends Model
{
    public const TYPES = ['topup', 'adjustment'];

    protected $fillable = ['provider', 'type', 'amount', 'funded_at', 'note', 'recorded_by'];

    protected $casts = [
        'amount' => 'decimal:2',
        'funded_at' => 'date',
    ];

    public function recordedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'recorded_by');
    }
}
