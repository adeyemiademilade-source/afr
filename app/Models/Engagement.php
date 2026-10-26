<?php

namespace App\Models;

use App\Models\Concerns\HasReference;
use Illuminate\Database\Eloquent\Builder;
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
    use \App\Models\Concerns\FlagsAttention;

    use HasFactory, HasReference, SoftDeletes;

    /**
     * status, amount, paid, documents_required, documents_uploaded were
     * dropped in 2026_08_03_020000_drop_order_tracking_columns_from_
     * engagements_table — an Engagement no longer tracks its own order
     * state directly. That now lives on the ServiceOrder row(s) created
     * under it (one per Service in the purchased Package), same as
     * branding/virtual-address/digital-marketing. See the computed
     * accessors below, which derive these from serviceOrders() instead.
     */
    protected $fillable = [
        'reference', 'client_id', 'advisor_id', 'package_id',
        // 'cart' when created by CartController::checkout() — see the
        // add_source_to_engagements_table migration. Null otherwise.
        'source',
        'sla_status', 'notes', 'completed_at',
        // Set once, at store() time, from the confirmed CAC name-search
        // step in the order wizard — see EngagementController::store().
        // Null for packages that don't map to a CAC entity type
        // (reservation, tin_vat).
        'proposed_name', 'cac_name_search_id',
        // Same idea, for the domain-search step (branding packages) —
        // see Package::DOMAIN_SEARCH_SERVICE_TYPES. Null for every other
        // package, including ones that use proposed_name/cac_name_search_id
        // instead — a package needs at most one of the two.
        'proposed_domain', 'domain_name_search_id',
        // Package-track intake answers from the order wizard's questions
        // step, keyed by question key — see
        // 2026_08_29_090000_add_answers_to_engagements_table and
        // EngagementController::store(). Rendered from the purchased
        // Package's resolved intake_questions, which always comes from
        // its mapped ServiceType (Package has no per-package override —
        // see Package::getIntakeQuestionsAttribute()).
        'answers',
    ];

    protected $casts = [
        'completed_at' => 'datetime',
        'answers' => 'array',
    ];

    /**
     * These aren't real columns anymore — appended so the client/admin
     * frontends (which still read e.status, e.amount, etc.) keep working
     * unchanged. Callers listing many engagements MUST eager-load
     * serviceOrders (see EngagementController::index()) or every row
     * triggers its own queries computing these.
     */
    protected $appends = ['status', 'amount', 'paid', 'refunded', 'documents_required', 'documents_uploaded', 'type'];

    protected static function referencePrefix(): string
    {
        return 'ENG';
    }

    /**
     * Engagements with at least one serviceOrder that isn't completed or
     * cancelled — i.e. still needs attention. Replaces the old direct
     * Engagement::whereNotIn('status', ['completed','cancelled']) queries
     * that broke once status stopped being a real column (see
     * Advisor::activeEngagements() and Client\ServiceOrderController::
     * browse(), both of which used that exact pattern). Mirrors the same
     * rollup logic as the status() accessor below.
     */
    public function scopeOpen(Builder $query): Builder
    {
        return $query->whereHas('serviceOrders', fn ($q) => $q->whereNotIn('status', ['completed', 'cancelled']));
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

    /**
     * Rolled up from this engagement's serviceOrders — the coarse status
     * every order shares (pending_payment/in_progress/completed/cancelled).
     * Richer CAC-specific state (documents_requested, cac_submitted, etc.)
     * now lives per-order in ServiceOrder.details.sub_status, same pattern
     * as branding/virtual-address/digital-marketing — it's no longer a
     * single engagement-wide value, since a bundled package can have some
     * filings done and others still pending.
     */
    protected function status(): Attribute
    {
        return Attribute::make(
            get: function () {
                $orders = $this->serviceOrders;

                if ($orders->isEmpty()) {
                    return 'pending_payment';
                }

                if ($orders->every(fn (ServiceOrder $o) => $o->status === 'cancelled')) {
                    return 'cancelled';
                }

                $active = $orders->reject(fn (ServiceOrder $o) => $o->status === 'cancelled');

                if ($active->every(fn (ServiceOrder $o) => $o->status === 'completed')) {
                    return 'completed';
                }

                if ($active->every(fn (ServiceOrder $o) => $o->status === 'pending_payment')) {
                    return 'pending_payment';
                }

                return 'in_progress';
            },
        );
    }

    /**
     * Sum of every serviceOrder's amount — replaces the flat package price
     * that used to be copied onto Engagement.amount at creation time.
     * Reflects per-service price_override/quantity from package_service,
     * not just Package.price.
     */
    protected function amount(): Attribute
    {
        return Attribute::make(
            get: fn () => $this->serviceOrders->sum('amount'),
        );
    }

    /** True only once every non-cancelled serviceOrder is paid. */
    protected function paid(): Attribute
    {
        return Attribute::make(
            get: function () {
                $active = $this->serviceOrders->reject(fn (ServiceOrder $o) => $o->status === 'cancelled');

                return $active->isNotEmpty() && $active->every(fn (ServiceOrder $o) => $o->paid);
            },
        );
    }

    /**
     * True once this order was refunded — see Payment::refund(): at least one
     * serviceOrder carries the refunded mark and every other one is
     * cancelled. (Refunding cancels the orders, so "every live order is
     * refunded" can't be the test: by then none of them is live.)
     */
    protected function refunded(): Attribute
    {
        return Attribute::make(
            get: function () {
                $orders = $this->serviceOrders;

                return $orders->contains(fn (ServiceOrder $o) => $o->refunded_at !== null)
                    && $orders->every(fn (ServiceOrder $o) => $o->refunded_at !== null || $o->status === 'cancelled');
            },
        );
    }

    /**
     * documents_required now lives per-order in ServiceOrder.details
     * (advisor sets it once they scope each filing, same as before — just
     * per-service now instead of one total for the whole case).
     */
    protected function documentsRequired(): Attribute
    {
        return Attribute::make(
            get: fn () => $this->serviceOrders->sum(fn (ServiceOrder $o) => $o->details['documents_required'] ?? 0),
        );
    }

    /**
     * Actual uploaded count, summed across each order's own polymorphic
     * documents() relation. Eager-load 'serviceOrders.documents' (or
     * withCount on that relation) when listing many engagements.
     */
    protected function documentsUploaded(): Attribute
    {
        return Attribute::make(
            get: fn () => $this->serviceOrders->sum(fn (ServiceOrder $o) => $o->documents_count ?? $o->documents->count()),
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

    /**
     * The name-search record that proved `proposed_name` was available at
     * submit time. Null for packages that skip the name-search step
     * (reservation, tin_vat — see EngagementController::store()).
     */
    public function cacNameSearch(): BelongsTo
    {
        return $this->belongsTo(CacNameSearch::class);
    }

    /**
     * The domain-search record that proved `proposed_domain` was available
     * at submit time. Null for every package except branding — see
     * Package::DOMAIN_SEARCH_SERVICE_TYPES.
     */
    public function domainNameSearch(): BelongsTo
    {
        return $this->belongsTo(DomainNameSearch::class);
    }

    /** "Please send us X" asks an advisor made of the client for the case as a whole. */
    public function documentRequests(): \Illuminate\Database\Eloquent\Relations\MorphMany
    {
        return $this->morphMany(DocumentRequest::class, 'documentable');
    }

    /**
     * Kept for any case-level document that isn't tied to one specific
     * filing. New document uploads for a given service now go against
     * that ServiceOrder directly instead (see ServiceOrder::documents()).
     */
    public function documents(): MorphMany
    {
        return $this->morphMany(Document::class, 'documentable');
    }

    public function payments(): MorphMany
    {
        return $this->morphMany(Payment::class, 'payable');
    }

    public function complianceObligations(): HasMany
    {
        return $this->hasMany(ComplianceObligation::class);
    }

    /**
     * The advisor's own working log for this case — see CaseNote /
     * AdvisorCaseController::addNote().
     */
    /**
     * Comment threads the client and staff keep on this order's
     * documents and intake answers — see OrderComment.
     */
    public function comments(): HasMany
    {
        return $this->hasMany(OrderComment::class);
    }

    /**
     * Whether the client can still change their own answers/documents —
     * closed once the whole order is completed or cancelled. Mirrors
     * ServiceOrder::isClientEditable(), off the rolled-up status.
     */
    public function isClientEditable(): bool
    {
        return ! in_array($this->status, ['completed', 'cancelled'], true);
    }

    public function caseNotes(): HasMany
    {
        return $this->hasMany(CaseNote::class)->latest();
    }

    /**
     * Dead legacy relations — branding_orders/virtual_address_orders/
     * digital_marketing_orders were dropped entirely in the prior
     * unification session. Left untouched here since fixing them is
     * outside this task's scope, but they will error if ever invoked.
     */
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

    /**
     * One ServiceOrder per Service in the purchased Package — created at
     * store() time (see EngagementController). This is now the single
     * source of truth for this engagement's order state; see the
     * status/amount/paid/documents_* accessors above. Not hasOne, since a
     * bundled package produces several of these under one engagement.
     */
    public function serviceOrders(): HasMany
    {
        return $this->hasMany(ServiceOrder::class);
    }

    /**
     * A paid cart order whose client still hasn't filled in the intake page
     * (Client\CartController::intake()). The Paystack redirect sends them
     * there straight after paying, but a bank transfer is only confirmed
     * later by staff — and a client can simply close the page — so My
     * Orders and the payment-confirmed email use this to point them back.
     */
    public function needsIntake(): bool
    {
        $this->loadMissing('serviceOrders');

        return $this->source === 'cart'
            && $this->paid
            && $this->status !== 'cancelled'
            && $this->serviceOrders->contains(
                fn (ServiceOrder $o) => $o->status !== 'cancelled' && ! $o->hasIntake()
            );
    }

    /** Staff "needs attention" rule — see FlagsAttention. */
    public function attentionReason(): ?string
    {
        if (! in_array($this->attributes['sla_status'] ?? null, ['at_risk', 'breached'], true)) {
            return null;
        }
        if (in_array($this->status, ['completed', 'cancelled'], true)) {
            return null;
        }

        return $this->attributes['sla_status'] === 'breached' ? 'SLA breached' : 'SLA at risk';
    }

    public function scopeNeedsAttention($query)
    {
        return $query->whereIn('sla_status', ['at_risk', 'breached'])->open();
    }
}
