<?php

namespace App\Models;

use App\Models\Concerns\HasReference;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Model;
use App\Models\ServiceOrder;

class Payment extends Model
{
    use HasFactory, HasReference, SoftDeletes;

    protected $fillable = [
        'reference', 'transaction_ref', 'client_id', 'payable_type', 'payable_id',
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

    /**
     * Whitelist of what a payment can be made against — same pattern as
     * JobAssignmentController::ASSIGNABLE_TYPES. Never resolve payable_type
     * from raw request input — only through this map.
     */
    public const PAYABLE_TYPES = [
        'engagement' => Engagement::class,
        'branding-order' => BrandingOrder::class,
        'virtual-address-order' => VirtualAddressOrder::class,
        'digital-marketing-order' => DigitalMarketingOrder::class,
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
            Engagement::class => 'Business Registration',
            BrandingOrder::class => 'Branding Order',
            VirtualAddressOrder::class => 'Virtual Address',
            DigitalMarketingOrder::class => 'Digital Marketing',
            ServiceOrder::class => 'Service Order',
            default => 'Order',
        };

        return "{$moduleLabel} ({$this->payable->reference})";
    }
}