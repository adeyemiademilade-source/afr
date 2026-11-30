<?php

namespace App\Models;

use App\Enums\UserRole;
use App\Support\VendorAgreement;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Collection;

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
        // Registration checklist — see 2026_11_05_100000_add_onboarding_to_vendors_table.
        'registration_number',
        'service_coverage',
        'qualifications',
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
        // Onboarding workflow (Vendor_Onboarding_Workflow.docx) — driven by
        // Admin\VendorOnboardingController and Admin\VendorAgreementController.
        'under_review_at',
        'screening_passed_at',
        'screened_by',
        'agreement_version',
        'agreement_accepted_at',
        'agreement_accepted_ip',
        'activated_at',
        'suspended_at',
        'suspension_reason',
    ];

    protected $casts = [
        'is_active' => 'boolean',
        'bank_details_updated_at' => 'datetime',
        'profile_submitted_at' => 'datetime',
        'verified_at' => 'datetime',
        'under_review_at' => 'datetime',
        'screening_passed_at' => 'datetime',
        'agreement_accepted_at' => 'datetime',
        'activated_at' => 'datetime',
        'suspended_at' => 'datetime',
    ];

    /**
     * The workflow's recommended statuses, plus 'rejected' — the existing
     * "changes requested" state, which the vendor needs in order to know what
     * to fix. Stored in vendors.verification_status.
     *
     *   pending      Registration received, awaiting review.
     *   under_review Documents and professional credentials being verified.
     *   active       Approved and eligible to receive service assignments.
     *   suspended    Temporarily ineligible for new assignments pending resolution.
     *   rejected     Sent back to the vendor to fix something and resubmit.
     */
    public const STATUS_PENDING = 'pending';
    public const STATUS_UNDER_REVIEW = 'under_review';
    public const STATUS_ACTIVE = 'active';
    public const STATUS_SUSPENDED = 'suspended';
    public const STATUS_REJECTED = 'rejected';

    public const VERIFICATION_STATUSES = [
        self::STATUS_PENDING,
        self::STATUS_UNDER_REVIEW,
        self::STATUS_ACTIVE,
        self::STATUS_SUSPENDED,
        self::STATUS_REJECTED,
    ];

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

    /**
     * Every service category the vendor asked for or has been mapped to.
     * Pivot approved_at NULL = requested at registration, set = approved by
     * DASformation. Use approvedServiceTypes() when allocating work.
     */
    public function serviceTypes(): BelongsToMany
    {
        return $this->belongsToMany(ServiceType::class, 'service_type_vendor')
            ->withPivot(['approved_at', 'approved_by'])
            ->withTimestamps();
    }

    public function approvedServiceTypes(): BelongsToMany
    {
        return $this->serviceTypes()->wherePivotNotNull('approved_at');
    }

    /** Supporting documents uploaded at registration or later. */
    public function documents(): HasMany
    {
        return $this->hasMany(VendorDocument::class)->latest();
    }

    /** Admin/staff who should hear about vendors waiting on them. */
    public static function reviewers(): Collection
    {
        return User::whereIn('role', [UserRole::Admin->value, UserRole::Staff->value])->get();
    }

    public function hasAcceptedAgreement(): bool
    {
        return ! empty($this->attributes['agreement_accepted_at']);
    }

    /** Accepted, but an older wording than the one currently in force. */
    public function agreementIsOutdated(): bool
    {
        return $this->hasAcceptedAgreement()
            && ($this->attributes['agreement_version'] ?? null) !== VendorAgreement::version();
    }

    /**
     * Is the partnership agreement waiting on this vendor right now? True
     * once screening has passed and they haven't accepted the current
     * wording. Vendors who are already ACTIVE are never nagged — they were
     * approved before the agreement existed, or have already been through
     * it — though they can still accept it from their profile.
     */
    public function agreementIsRequested(): bool
    {
        return ($this->attributes['verification_status'] ?? null) !== self::STATUS_ACTIVE
            && ! empty($this->attributes['screening_passed_at'])
            && (! $this->hasAcceptedAgreement() || $this->agreementIsOutdated());
    }

    /**
     * The single rule for "can this vendor be given new work": approved
     * (status active — not pending, under review, suspended or sent back)
     * and not switched off by an admin. Used by the assignment endpoint.
     */
    public function isAssignable(): bool
    {
        return ($this->attributes['verification_status'] ?? null) === self::STATUS_ACTIVE
            && (bool) ($this->attributes['is_active'] ?? false);
    }

    /**
     * Can this vendor take work in the given service category? A vendor with
     * no approved mappings at all (set up before mapping existed) is treated
     * as unrestricted so existing arrangements keep working; once any
     * mapping exists, only mapped categories qualify.
     */
    public function coversServiceType(?int $serviceTypeId): bool
    {
        if (! $serviceTypeId) {
            return true;
        }

        $approved = $this->approvedServiceTypes()->pluck('service_types.id');

        return $approved->isEmpty() || $approved->contains($serviceTypeId);
    }

    /**
     * Vendors who can be given new work right now — the same rule as
     * isAssignable() and the category check in JobAssignmentController::store,
     * expressed as a query so the assign pickers only offer valid choices.
     * Pass a service type id to also drop vendors mapped only to other
     * categories (vendors with no mappings stay unrestricted, as in
     * coversServiceType()).
     */
    public function scopeAssignable($query, ?int $serviceTypeId = null)
    {
        $query->where('verification_status', self::STATUS_ACTIVE)
            ->where('is_active', true);

        if ($serviceTypeId) {
            $query->where(function ($q) use ($serviceTypeId) {
                $q->whereDoesntHave('approvedServiceTypes')
                    ->orWhereHas('approvedServiceTypes', fn ($t) => $t->where('service_types.id', $serviceTypeId));
            });
        }

        return $query;
    }

    /**
     * Picker payload: id + name, plus the approved category ids so a page
     * that serves many orders at once can narrow the list per order.
     *
     * @return \Illuminate\Support\Collection<int, array{id: int, name: string, service_type_ids: array<int, int>}>
     */
    public static function assignmentOptions(?int $serviceTypeId = null, bool $withCoverage = false): Collection
    {
        return static::assignable($serviceTypeId)
            ->when($withCoverage, fn ($q) => $q->with('approvedServiceTypes:service_types.id'))
            ->orderBy('name')
            ->get(['id', 'name'])
            ->map(fn (Vendor $v) => [
                'id' => $v->id,
                'name' => $v->name,
                'service_type_ids' => $withCoverage
                    ? $v->approvedServiceTypes->pluck('id')->map(fn ($id) => (int) $id)->all()
                    : [],
            ]);
    }

    /**
     * The five workflow steps, for the tracker shown to admin and to the
     * vendor. state is done | current | todo.
     *
     * @return array<int, array{key: string, label: string, state: string}>
     */
    public function onboardingSteps(): array
    {
        $status = $this->attributes['verification_status'] ?? self::STATUS_PENDING;
        $active = $status === self::STATUS_ACTIVE;

        $registered = ! empty($this->attributes['profile_submitted_at']) || $active;
        $screened = ! empty($this->attributes['screening_passed_at']) || $active;
        $agreed = $this->hasAcceptedAgreement();

        $states = [
            'registration' => $registered ? 'done' : 'current',
            'screening' => $screened ? 'done' : ($registered ? 'current' : 'todo'),
            'agreement' => $agreed ? 'done' : ($screened ? 'current' : 'todo'),
            'activation' => $active ? 'done' : (($screened && $agreed) ? 'current' : 'todo'),
        ];

        return [
            ['key' => 'registration', 'label' => 'Registration', 'state' => $states['registration']],
            ['key' => 'screening', 'label' => 'Verification & screening', 'state' => $states['screening']],
            ['key' => 'agreement', 'label' => 'Partnership agreement', 'state' => $states['agreement']],
            ['key' => 'activation', 'label' => 'Service mapping & activation', 'state' => $states['activation']],
        ];
    }

    /** The admin/staff member who approved this vendor's screening, if any. */
    public function screenedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'screened_by');
    }

    /** The admin who last verified this vendor's profile, if any. */
    public function verifiedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'verified_by');
    }

    /**
     * Staff "needs attention" rule — see FlagsAttention. Only what an
     * admin can act on: a new registration to pick up, screening still to
     * finish, or a fully-prepared vendor waiting to be activated. A vendor
     * who has passed screening but not yet accepted the agreement is
     * waiting on THEM, so it is not flagged. Keep in step with the scope.
     */
    public function attentionReason(): ?string
    {
        $status = $this->attributes['verification_status'] ?? null;

        if ($status === self::STATUS_PENDING && ! empty($this->attributes['profile_submitted_at'])) {
            return 'Registration awaiting review';
        }

        if ($status === self::STATUS_UNDER_REVIEW) {
            if (empty($this->attributes['screening_passed_at'])) {
                return 'Screening in progress';
            }

            if ($this->hasAcceptedAgreement()) {
                return 'Ready to activate';
            }
        }

        return null;
    }

    public function scopeNeedsAttention($query)
    {
        return $query->where(function ($q) {
            $q->where(fn ($p) => $p->where('verification_status', self::STATUS_PENDING)->whereNotNull('profile_submitted_at'))
                ->orWhere(fn ($u) => $u->where('verification_status', self::STATUS_UNDER_REVIEW)
                    ->where(fn ($w) => $w->whereNull('screening_passed_at')->orWhereNotNull('agreement_accepted_at')));
        });
    }
}
