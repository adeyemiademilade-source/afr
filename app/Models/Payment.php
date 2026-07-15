<?php

namespace App\Models;

use App\Models\Concerns\HasReference;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Model;

class Payment extends Model
{
    use HasFactory, HasReference, SoftDeletes;

    protected $fillable = [
        'reference', 'transaction_ref', 'client_id', 'engagement_id',
        'amount', 'type', 'provider', 'status', 'meta',
        'confirmed_by', 'confirmed_at', 'paid_at',
    ];

    protected $casts = [
        'amount' => 'decimal:2',
        'meta' => 'array',
        'confirmed_at' => 'datetime',
        'paid_at' => 'datetime',
    ];

    protected static function referencePrefix(): string
    {
        return 'PAY';
    }

    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }

    public function engagement(): BelongsTo
    {
        return $this->belongsTo(Engagement::class);
    }

    public function confirmedBy(): BelongsTo
    {
        return $this->belongsTo(Advisor::class, 'confirmed_by');
    }
}
