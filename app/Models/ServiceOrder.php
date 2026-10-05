<?php

namespace App\Models;

use App\Models\Concerns\HasReference;
use App\Services\ComplianceObligationGenerator;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\MorphMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Model;

class ServiceOrder extends Model
{
    use HasFactory, HasReference, SoftDeletes;

    protected $fillable = [
        'reference', 'client_id', 'engagement_id', 'advisor_id', 'service_id',
        'status', 'amount', 'paid', 'notes', 'details',
    ];

    protected $casts = [
        'amount' => 'decimal:2',
        'paid' => 'boolean',
        'details' => 'array',
    ];

    protected static function referencePrefix(): string
    {
        return 'SVO';
    }

    /**
     * Hooks ComplianceObligationGenerator to both paths that can land an
     * order on "completed" — created directly with that status (e.g. a
     * seeder), or updated into it later. IMPORTANT: this only fires on
     * genuine Eloquent model saves ($order->update(...) / ::create(...)).
     * A mass update via query builder (Model::query()->update([...]))
     * does NOT fire these events — see Admin\EngagementController::
     * update()'s bulk status-apply, which was changed to save() each
     * affected order individually specifically so this still fires.
     */
    protected static function booted(): void
    {
        static::created(function (ServiceOrder $order) {
            if ($order->status === 'completed') {
                ComplianceObligationGenerator::generateFor($order);
            }
        });

        static::updated(function (ServiceOrder $order) {
            if ($order->wasChanged('status') && $order->status === 'completed') {
                ComplianceObligationGenerator::generateFor($order);
            }
        });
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

    public function service(): BelongsTo
    {
        return $this->belongsTo(Service::class);
    }

    public function payments(): MorphMany
    {
        return $this->morphMany(Payment::class, 'payable');
    }

    /**
     * Documents required for this order's service (see
     * Service::intake_required_documents, which resolves to the
     * service's own override or its ServiceType's) get uploaded against
     * the order directly now that Document.documentable is polymorphic —
     * standalone service orders no longer need an Engagement to hang
     * documents off of.
     */
    public function documents(): MorphMany
    {
        return $this->morphMany(Document::class, 'documentable');
    }

    /** "Please send us X" asks an advisor made of the client for this filing. */
    public function documentRequests(): MorphMany
    {
        return $this->morphMany(DocumentRequest::class, 'documentable');
    }

    /**
     * Comment threads the client and staff keep on this order's
     * documents and intake answers — see OrderComment.
     */
    public function comments(): HasMany
    {
        return $this->hasMany(OrderComment::class);
    }

    /**
     * Whether the client can still change their own answers/documents on
     * this order. Closed once the work is finished or the order cancelled.
     */
    public function isClientEditable(): bool
    {
        return ! in_array($this->status, ['completed', 'cancelled'], true);
    }

    /**
     * Type-specific richer state (e.g. in_review, revision_requested,
     * active, expiring_soon) that doesn't fit the coarse top-level
     * `status` enum every order shares. Absent means unset, same
     * "empty not null" convention as ServiceType::intake_questions.
     */
    public function getSubStatusAttribute(): ?string
    {
        return $this->details['sub_status'] ?? null;
    }
}