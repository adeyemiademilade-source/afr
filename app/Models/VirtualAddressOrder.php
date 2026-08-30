<?php

namespace App\Models;

use App\Models\Concerns\HasReference;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\MorphMany;

class VirtualAddressOrder extends Model
{
    use HasFactory, HasReference, SoftDeletes;

    protected $fillable = [
        'reference',
        'client_id',
        'engagement_id',
        'advisor_id',
        'location_id',
        'plan',
        'status',
        'mail_forwarding_enabled',
        'amount',
        'paid',
        'start_date',
        'end_date',
        'auto_renew',
        'notes',
    ];

    protected $casts = [
        'mail_forwarding_enabled' => 'boolean',
        'amount' => 'decimal:2',
        'paid' => 'boolean',
        'start_date' => 'date',
        'end_date' => 'date',
        'auto_renew' => 'boolean',
    ];

    protected static function referencePrefix(): string
    {
        return 'VAD';
    }

    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }

    public function engagement(): BelongsTo
    {
        return $this->belongsTo(Engagement::class);
    }

    public function advisor(): BelongsTo
    {
        return $this->belongsTo(Advisor::class);
    }

    // package() removed — package_id column dropped
    // (2026_08_01_000000_drop_package_id_from_virtual_address_orders_table),
    // was never in $fillable and had no live usage.

    public function location(): BelongsTo
    {
        return $this->belongsTo(Location::class);
    }

    public function payments(): MorphMany
    {
        return $this->morphMany(Payment::class, 'payable');
    }
}