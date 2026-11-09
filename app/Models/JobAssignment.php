<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\MorphTo;

class JobAssignment extends Model
{
    protected $fillable = [
        'vendor_id',
        'assignable_type',
        'assignable_id',
        'assigned_by',
        'status',
        'progress_notes',
        'completed_at',
        // Vendor's own proposed price for the job — see
        // 2026_09_13_000000_add_quote_to_job_assignments_table. Separate
        // from the client-facing amount/paid on the underlying
        // Engagement/ServiceOrder, which is what the client owes, not
        // what the vendor is asking to be paid.
        'quoted_amount',
        'quote_notes',
        'quoted_at',
        // Itemized invoice + admin review workflow — see
        // 2026_09_14_000000_add_invoice_to_job_assignments_table.
        // quote_lines is the array of {description, price} rows the
        // vendor built the quote from; quoted_amount stays the computed
        // total. quote_status/quote_reviewed_by/quote_reviewed_at/
        // quote_review_notes track admin's approve/return decision —
        // see VendorJobController::submitQuote (vendor side) and
        // Admin\JobAssignmentController::approveQuote()/returnQuote()
        // (admin side).
        'quote_lines',
        'quote_status',
        'quote_reviewed_by',
        'quote_reviewed_at',
        'quote_review_notes',
        // Vendor's accept/decline of the assignment, and the scope and
        // timeline they are accepting — see
        // 2026_11_05_100200_add_acceptance_to_job_assignments_table.
        'acceptance_status',
        'responded_at',
        'decline_reason',
        'due_at',
        'scope_notes',
    ];

    protected $casts = [
        'responded_at' => 'datetime',
        'due_at' => 'date',
        'completed_at' => 'datetime',
        'quoted_amount' => 'decimal:2',
        'quoted_at' => 'datetime',
        'quote_lines' => 'array',
        'quote_reviewed_at' => 'datetime',
    ];

    public const STATUSES = ['pending', 'in_progress', 'completed', 'on_hold'];

    public const QUOTE_STATUSES = ['draft', 'submitted', 'approved', 'returned'];

    /**
     * pending  = assigned, vendor has not responded yet
     * accepted = vendor confirmed availability, scope and timeline
     * declined = vendor turned it down; admin needs to reassign
     */
    public const ACCEPTANCE_STATUSES = ['pending', 'accepted', 'declined'];

    public function vendor(): BelongsTo
    {
        return $this->belongsTo(Vendor::class);
    }

    /** The admin/staff user who last approved or returned this invoice, if any. */
    public function quoteReviewedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'quote_reviewed_by');
    }

    public function assignable(): MorphTo
    {
        return $this->morphTo();
    }

    public function assignedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_by');
    }

    public function files(): HasMany
    {
        return $this->hasMany(JobAssignmentFile::class);
    }

    public function reports(): HasMany
    {
        return $this->hasMany(JobAssignmentReport::class);
    }

    /**
     * Money actually disbursed to the vendor against this invoice —
     * see Admin\VendorPaymentController. A hasMany, not a hasOne:
     * part-payments are allowed, so an approved invoice can be settled
     * over several transfers.
     */
    public function payments(): HasMany
    {
        return $this->hasMany(VendorPayment::class);
    }
}
