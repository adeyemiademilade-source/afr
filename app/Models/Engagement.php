<?php

namespace App\Models;

use App\Models\Concerns\HasReference;
use Illuminate\Database\Eloquent\Relations\MorphMany;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Model;

class Engagement extends Model
{
    use HasFactory, HasReference, SoftDeletes;

    protected $fillable = [
        'reference', 'client_id', 'advisor_id', 'package_id', 'status',
        'sla_status', 'amount', 'paid', 'documents_required',
        'documents_uploaded', 'notes', 'completed_at',
    ];

    protected $casts = [
        'amount' => 'decimal:2',
        'paid' => 'boolean',
        'completed_at' => 'datetime',
    ];

    protected static function referencePrefix(): string
    {
        return 'ENG';
    }

    /**
     * Backward-compatible accessor for code (or old frontend expectations)
     * still reading $engagement->type after the type column was dropped in
     * favour of package_id. Delegates to the related package's service_type.
     */
    protected function type(): Attribute
    {
        return Attribute::make(
            get: fn () => $this->package?->service_type,
        );
    }

    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }

    public function advisor(): BelongsTo
    {
        return $this->belongsTo(Advisor::class);
    }

    public function package(): BelongsTo
    {
        return $this->belongsTo(Package::class);
    }

    public function documents(): HasMany
    {
        return $this->hasMany(Document::class);
    }

    public function payments(): MorphMany
    {
        return $this->morphMany(Payment::class, 'payable');
    }   

    public function complianceObligations(): HasMany
    {
        return $this->hasMany(ComplianceObligation::class);
    }

    public function brandingOrder(): HasOne
    {
        return $this->hasOne(BrandingOrder::class);
    }

    public function virtualAddressOrder(): HasOne
    {
        return $this->hasOne(VirtualAddressOrder::class);
    }

    public function digitalMarketingOrder(): HasOne
    {
        return $this->hasOne(DigitalMarketingOrder::class);
    }
}
