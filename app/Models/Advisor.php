<?php

namespace App\Models;

use App\Models\Concerns\HasReference;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Model;

class Advisor extends Model
{
    use \App\Models\Concerns\FlagsAttention;

    use HasFactory, HasReference, SoftDeletes;

    protected $fillable = [
        'reference', 'user_id', 'title', 'department',
        'location', 'status', 'max_cases', 'last_seen_at',
        'bio', 'photo_url',
        // CV / certification — see 2026_10_10_000000_add_document_to_advisors_table.
        'document_path', 'document_original_name',
        // Onboarding/verification workflow — see
        // 2026_09_16_000004_add_verification_to_advisors_table and
        // AdvisorController::verify()/reject() /
        // AdvisorProfileController, mirroring Vendor's equivalents.
        'verification_status',
        'verification_notes',
        'profile_submitted_at',
        'verified_at',
        'verified_by',
    ];

    protected $casts = [
        'last_seen_at' => 'datetime',
        'profile_submitted_at' => 'datetime',
        'verified_at' => 'datetime',
    ];

    public const VERIFICATION_STATUSES = ['pending', 'verified', 'rejected'];

    protected static function referencePrefix(): string
    {
        return 'ADV';
    }

    /**
     * HasReference's default uses max('id') which skips soft-deleted rows, so
     * after an advisor is removed the next one is given the same ADV-xxx
     * (still held by the trashed row) and the unique index rejects the insert.
     */
    protected function generateReference(): string
    {
        $next = (int) (static::withTrashed()->max('id') ?? 0) + 1;

        return sprintf('%s-%03d', static::referencePrefix(), $next);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * The advisor's photo follows their account avatar (Settings >
     * Profile) automatically — change it there and every place that shows
     * the advisor (client portal, dashboard, My Profile) updates with it.
     * The stored `photo_url` column is only the fallback for advisors who
     * haven't uploaded an account photo. Use getRawOriginal('photo_url')
     * for the stored value.
     */
    protected function photoUrl(): Attribute
    {
        return Attribute::get(fn (?string $value) => $this->user?->avatar ?: $value);
    }

    /** True when the photo is coming from the linked account's avatar. */
    public function photoFollowsAccount(): bool
    {
        return filled($this->user?->avatar);
    }

    /** The admin who last verified this advisor's profile, if any. */
    public function verifiedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'verified_by');
    }

    public function engagements(): HasMany
    {
        return $this->hasMany(Engagement::class);
    }

    /**
     * FIXED — Engagement.status was dropped (it's now a computed accessor
     * derived from serviceOrders, not a real column, so it can't be
     * filtered on directly in SQL). Engagement::scopeOpen() carries the
     * replacement query — an engagement counts as "active" if it has at
     * least one serviceOrder that isn't completed/cancelled.
     */
    public function activeEngagements(): HasMany
    {
        return $this->engagements()->open();
    }

    public function documentsReviewed(): HasMany
    {
        return $this->hasMany(Document::class, 'reviewed_by');
    }

    public function paymentsConfirmed(): HasMany
    {
        return $this->hasMany(Payment::class, 'confirmed_by');
    }

    /**
     * Standalone orders (not part of a package/case) this advisor holds that
     * are still open. They count toward max_cases next to activeEngagements()
     * — before, an advisor could be handed any number of standalone orders
     * and never look "full".
     *
     * A filing INSIDE a case someone else owns (a "partial" advisor) is
     * deliberately not counted: it's a slice of that case, not a case of
     * their own.
     */
    public function openStandaloneOrders(): HasMany
    {
        return $this->serviceOrders()
            ->whereNull('engagement_id')
            ->whereNotIn('status', ['completed', 'cancelled']);
    }

    /** Open cases + open standalone orders — what max_cases is measured against. */
    public function openCaseCount(): int
    {
        return $this->activeEngagements()->count() + $this->openStandaloneOrders()->count();
    }

    /**
     * Why this advisor can't be given more work right now, or null if they
     * can: not verified yet, or already at max_cases. The one rule every
     * admin assignment path goes through (EngagementController::store /
     * assignAdvisor, ServiceOrderController::store / update), so they can't
     * drift apart again.
     *
     * $addsToCaseload = false skips the capacity half — used for a filing
     * inside an existing case, which doesn't add a case to their load.
     */
    public function assignmentBlocker(bool $addsToCaseload = true): ?string
    {
        // Advisors complete their own profile (AdvisorProfileController) and
        // admin reviews it at /admin/advisors before anything goes to them —
        // mirrors the vendor verification guard in JobAssignmentController::store.
        if ($this->verification_status !== 'verified') {
            return 'This advisor cannot be assigned work yet, pending a review of their profile.';
        }

        if ($addsToCaseload && $this->openCaseCount() >= $this->max_cases) {
            return 'This advisor is already at capacity.';
        }

        return null;
    }

    /**
     * All orders logged against this advisor, across every service type
     * — replaces the three separate brandingOrders()/virtualAddressOrders()/
     * digitalMarketingOrders() relations that pointed at now-dropped
     * tables (see the service-order unification design doc).
     */
    public function serviceOrders(): HasMany
    {
        return $this->hasMany(ServiceOrder::class);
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
