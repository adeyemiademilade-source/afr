<?php

namespace App\Models;

use App\Models\Concerns\HasReference;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\MorphMany;

class BrandingOrder extends Model
{
    use HasFactory, HasReference, SoftDeletes;

    protected $fillable = [
        'reference', 'client_id', 'engagement_id', 'advisor_id', 'package_id',
        'status', 'amount', 'paid', 'revisions_included', 'revisions_used',
        'brief', 'deliverable_path', 'delivered_at', 'due_date', 'notes',
    ];

    protected $casts = [
        'amount' => 'decimal:2',
        'paid' => 'boolean',
        'delivered_at' => 'datetime',
        'due_date' => 'date',
    ];

    protected static function referencePrefix(): string
    {
        return 'BRD';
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

    public function package(): BelongsTo
    {
        return $this->belongsTo(Package::class);
    }

    public function payments(): MorphMany
    {
        return $this->morphMany(Payment::class, 'payable');
    }
}
