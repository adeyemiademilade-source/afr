<?php

namespace App\Models;

use App\Models\Concerns\HasReference;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A disbursement to a vendor against one of their submitted invoices
 * (JobAssignment.quote_lines/quoted_amount). Recorded by admin from the
 * vendor page, with an optional payment certificate/receipt the vendor
 * then confirms (or disputes) from their own job detail page.
 *
 * See 2026_09_15_020000_create_vendor_payments_table for why this is a
 * separate table from the client-facing `payments`.
 */
class VendorPayment extends Model
{
    use HasReference;

    protected $fillable = [
        'reference',
        'job_assignment_id',
        'vendor_id',
        'paid_by',
        'amount',
        'method',
        'transaction_ref',
        'paid_at',
        'note',
        'receipt_path',
        'receipt_original_name',
        'receipt_mime_type',
        'receipt_size_bytes',
        'confirmation_status',
        'confirmation_notes',
        'confirmed_at',
    ];

    protected $casts = [
        'amount' => 'decimal:2',
        'paid_at' => 'datetime',
        'confirmed_at' => 'datetime',
    ];

    public const METHODS = ['bank_transfer', 'cash', 'cheque', 'mobile_money', 'other'];

    public const CONFIRMATION_STATUSES = ['pending', 'confirmed', 'disputed'];

    protected static function referencePrefix(): string
    {
        return 'VPY';
    }

    public function jobAssignment(): BelongsTo
    {
        return $this->belongsTo(JobAssignment::class);
    }

    public function vendor(): BelongsTo
    {
        return $this->belongsTo(Vendor::class);
    }

    public function paidBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'paid_by');
    }
}
