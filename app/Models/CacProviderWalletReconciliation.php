<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** One comparison of a provider's own wallet balance against the books (see App\Support\CacWallets::reconcile). */
class CacProviderWalletReconciliation extends Model
{
    protected $fillable = [
        'provider', 'ledger_balance', 'provider_balance', 'variance',
        'adjustment_entry_id', 'note', 'recorded_by',
    ];

    protected $casts = [
        'ledger_balance' => 'decimal:2',
        'provider_balance' => 'decimal:2',
        'variance' => 'decimal:2',
    ];

    public function recordedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'recorded_by');
    }
}
