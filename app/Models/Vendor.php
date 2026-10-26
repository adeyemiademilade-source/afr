<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Vendor extends Model
{
    use \App\Models\Concerns\FlagsAttention;

    protected $fillable = [
        'user_id',
        'name',
        'contact_name',
        'email',
        'phone',
        'address',
        'category',
        'service_type',
        'payment_term',
        // Where this vendor gets paid — see
        // 2026_09_15_030000_add_bank_details_to_vendors_table.
        'bank_name',
        'account_name',
        'account_number',
        'bank_details_updated_at',
        'notes',
        'document_path',
        'document_original_name',
        'is_active',
        // Verification workflow — see
        // 2026_09_13_010000_add_verification_to_vendors_table and
        // VendorProfileController/VendorController::verify()/reject().
        'verification_status',
        'verification_notes',
        'profile_submitted_at',
        'verified_at',
        'verified_by',
    ];

    protected $casts = [
        'is_active' => 'boolean',
        'bank_details_updated_at' => 'datetime',
        'profile_submitted_at' => 'datetime',
        'verified_at' => 'datetime',
    ];

    public const VERIFICATION_STATUSES = ['pending', 'verified', 'rejected'];

    /**
     * The payout fields, shared by both places that can edit them
     * (VendorProfileController for the vendor's own registration/profile
     * form, VendorController for the admin CRUD) so the two can't drift
     * on which columns count as bank details.
     */
    public const BANK_FIELDS = ['bank_name', 'account_name', 'account_number'];

    /** True once there's enough on file to actually send money. */
    public function getHasBankDetailsAttribute(): bool
    {
        return filled($this->bank_name) && filled($this->account_number);
    }

    /**
     * The login account for this vendor, if one exists (role: 'vendor').
     * Nullable — a vendor record can exist before an account is invited/
     * created for it.
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function jobAssignments(): HasMany
    {
        return $this->hasMany(JobAssignment::class);
    }

    /**
     * The negotiation/chat thread with admin/staff — see VendorMessage
     * and Admin\VendorChatController. One flat thread per vendor,
     * same shape as Client::messages() for the client<->advisor chat.
     */
    public function messages(): HasMany
    {
        return $this->hasMany(VendorMessage::class);
    }

    /**
     * Every disbursement made to this vendor, across all their jobs.
     * Denormalized off vendor_payments.vendor_id so per-vendor totals
     * don't have to join through job assignments — see
     * Admin\VendorPaymentController::store.
     */
    public function payments(): HasMany
    {
        return $this->hasMany(VendorPayment::class);
    }

    /** The admin who last verified this vendor's profile, if any. */
    public function verifiedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'verified_by');
    }

    /** Staff "needs attention" rule — see FlagsAttention. */
    public function attentionReason(): ?string
    {
        return ($this->attributes['verification_status'] ?? null) === 'pending' && ! empty($this->attributes['profile_submitted_at'])
            ? 'Profile awaiting verification'
            : null;
    }

    public function scopeNeedsAttention($query)
    {
        return $query->where('verification_status', 'pending')->whereNotNull('profile_submitted_at');
    }
}
