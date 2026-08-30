<?php

namespace App\Http\Controllers\Client;

use App\Http\Controllers\Controller;
use App\Models\CacNameSearch;
use App\Models\Document;
use App\Models\DomainNameSearch;
use App\Models\Engagement;
use App\Models\Package;
use App\Models\ServiceOrder;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Client-facing, self-service slice of Admin\EngagementController: a
 * client can create a business-registration order and track it, but
 * can't change status/sla_status/advisor_id — those stay staff actions
 * in the admin module.
 *
 * ASSUMPTION — I don't have User/Client models, so I don't know the
 * real relation. Replace $request->user()->client with whatever
 * actually resolves the logged-in user's Client row.
 */
class EngagementController extends Controller
{
    /**
     * Package::service_type values sold through THIS module. virtual_address
     * / digital_marketing packages are bought through their own
     * client-portal modules, not this form. 'branding' and (new)
     * 'domain_registration' both live here since they need the same
     * engagement/service-order shape as the CAC-mapped types below —
     * 'domain_registration' with a domain-search step instead of a CAC
     * one (see Package::DOMAIN_SEARCH_SERVICE_TYPES / verifyDomainSearch()),
     * 'branding' with neither, now that domain/hosting services (the
     * only branding line items that ever needed a domain check) moved
     * out into their own 'domain-hosting' ServiceType/'domain_registration'
     * package category — see ServiceSeeder's domain-hosting block and
     * PackageSeeder's PKG-004 (no longer bundles Domain Name
     * Registration) / PKG-007 (the new package that does) entries. A
     * 'branding' package purchased here now simply skips
     * verifyDomainSearch() (falls through the same as
     * business_name/private_ltd/etc. skip it today) and gets its
     * intake_questions from the now-logo-only 'branding' ServiceType.
     */
    protected array $businessRegServiceTypes = [
        'business_name', 'private_ltd', 'plc', 'llp',
        'ngo_trustee', 'trademark', 'reservation', 'tin_vat',
        'branding', 'domain_registration',
    ];

    public function index(Request $request): Response
    {
        $client = $request->user()->client;

        $engagements = Engagement::query()
            ->where('client_id', $client->id)
            ->with([
                'package:id,name,service_type,price,billing_cycle',
                'advisor.user:id,name',
                // status/amount/paid/documents_* are computed from these —
                // eager-load or every row triggers its own queries.
                'serviceOrders.service:id,name',
                'serviceOrders.documents',
            ])
            ->with(['payments' => fn ($q) => $q->latest()->limit(1)])
            ->latest()
            ->paginate(10)
            ->withQueryString();

        return Inertia::render('client/business-registration/Index', [
            'engagements' => $engagements,
            // NEW — services eager-loaded so the "New order" modal can
            // show what's actually included in a package before the
            // client commits to it, same services list store() later
            // turns into one ServiceOrder each.
            'packages' => Package::active()
                ->whereIn('service_type', $this->businessRegServiceTypes)
                ->with('services:id,name,price')
                ->orderBy('sort_order')
                ->get(['id', 'name', 'service_type', 'price', 'billing_cycle', 'turnaround_estimate']),
        ]);
    }

    public function show(Engagement $engagement): Response
    {
        $this->authorizeOwner($engagement);

        $engagement->load([
            'package',
            'advisor.user:id,name',
            'documents',
            'payments',
            'complianceObligations',
            'serviceOrders.service.serviceType',
            'serviceOrders.documents',
            'serviceOrders.payments',
        ]);

        return Inertia::render('client/business-registration/Show', [
            'engagement' => $engagement,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $client = $request->user()->client;

        $validated = $request->validate([
            'package_id' => ['required', Rule::exists('packages', 'id')->where('is_active', true)],
            'notes' => ['nullable', 'string'],
            'proposed_name' => ['nullable', 'string', 'min:3', 'max:255'],
            'cac_name_search_id' => ['nullable', 'integer'],
            // Set when the client already owns the name and typed it in
            // directly, rather than running (and confirming) a fresh
            // availability search — see verifyNameSearch()'s bypass branch.
            'has_own_name' => ['nullable', 'boolean'],
            'proposed_domain' => ['nullable', 'string', 'min:4', 'max:255'],
            'domain_name_search_id' => ['nullable', 'integer'],
            'has_own_domain' => ['nullable', 'boolean'],
            // Dynamic intake answers from the order wizard's package-
            // track questions step — rendered from the selected
            // Package's resolved intake_questions (always its mapped
            // ServiceType's, since a package has no override — see
            // Package::getIntakeQuestionsAttribute()). Same "trust the
            // JSON, don't validate key-by-key against the schema" stance
            // as ServiceOrderController::store()'s identical field.
            'answers' => ['nullable', 'array'],
            'answers.*' => ['nullable', 'string'],
            // Documents collected in the same step — required-slot
            // uploads carry `type` matching an entry from the package's
            // resolved intake_required_documents; client-added extras
            // carry `type` = 'other' plus a free-text `description`.
            // Entries with no file attached are skipped, not rejected —
            // same contract as ServiceOrderController::store().
            'documents' => ['nullable', 'array'],
            'documents.*.type' => ['nullable', 'string', 'max:255'],
            'documents.*.description' => ['nullable', 'string', 'max:500'],
            'documents.*.file' => ['nullable', 'file', 'max:10240', 'mimes:pdf,jpg,jpeg,png'],
        ]);

        $package = Package::with('services')->findOrFail($validated['package_id']);

        abort_unless(
            in_array($package->service_type, $this->businessRegServiceTypes, true),
            422,
            'That package is not a business registration package.'
        );

        abort_if(
            $package->services->isEmpty(),
            422,
            'This package has no services configured — contact support.'
        );

        $nameResult = $this->verifyNameSearch($request, $package, $validated);
        $domainResult = $this->verifyDomainSearch($request, $package, $validated);

        $engagement = DB::transaction(function () use ($client, $package, $validated, $nameResult, $domainResult) {
            $engagement = Engagement::create([
                'client_id' => $client->id,
                'package_id' => $package->id,
                'notes' => $validated['notes'] ?? null,
                'sla_status' => 'on_track',
                'proposed_name' => $nameResult['proposed_name'],
                'cac_name_search_id' => $nameResult['cac_name_search_id'],
                'proposed_domain' => $domainResult['proposed_domain'],
                'domain_name_search_id' => $domainResult['domain_name_search_id'],
                'answers' => ! empty($validated['answers']) ? $validated['answers'] : null,
            ]);

            // One ServiceOrder per Service in the package. Pricing comes
            // from package_service's pivot (price_override/quantity),
            // falling back to the service's own price — same math
            // Package::computed_services_total already uses.
            foreach ($package->services as $service) {
                $unitPrice = $service->pivot->price_override ?? $service->price;

                ServiceOrder::create([
                    'client_id' => $client->id,
                    'engagement_id' => $engagement->id,
                    'service_id' => $service->id,
                    'status' => 'pending_payment',
                    'amount' => $unitPrice * $service->pivot->quantity,
                    'paid' => false,
                    // advisor sets the real count once they scope the case,
                    // same as before — just per-service now instead of one
                    // total on the engagement.
                    'details' => ['documents_required' => 0],
                ]);
            }

            return $engagement;
        });

        // Outside the transaction above, same as
        // ServiceOrderController::store()'s identical loop — file
        // storage isn't transactional, so there's nothing to roll back
        // here even if a later upload in the loop failed, and the
        // Engagement row itself is already committed by this point.
        // Attached to the Engagement directly (documentable_type =
        // Engagement::class) rather than to any one of its
        // serviceOrders — these answer the PACKAGE's intake questions,
        // not one specific bundled service's, same scope as `answers`
        // above. Engagement::documentsRequired()/documentsUploaded()
        // don't currently roll these up (they only sum each
        // serviceOrder's own documents — see those accessors' doc
        // comments); that's an existing, deliberate "case-level
        // documents aren't part of the per-filing doc count" design,
        // not something this change alters.
        foreach ($validated['documents'] ?? [] as $doc) {
            if (empty($doc['file'])) {
                continue;
            }

            $file = $doc['file'];
            $path = $file->store('documents/engagement/' . $engagement->id, 'local');

            Document::create([
                'client_id' => $client->id,
                'documentable_type' => Engagement::class,
                'documentable_id' => $engagement->id,
                'type' => $doc['type'] ?? 'other',
                'description' => $doc['description'] ?? null,
                'file_path' => $path,
                'original_filename' => $file->getClientOriginalName(),
                'mime_type' => $file->getMimeType(),
                'size_bytes' => $file->getSize(),
                'status' => 'pending',
            ]);
        }

        return redirect()
            ->route('portal.business-registration.show', $engagement)
            ->with('status', 'Registration order submitted.');
    }

    /**
     * Client self-service cancel. Named "destroy" for the resource route,
     * but doesn't delete the Engagement row — it cancels every one of its
     * serviceOrders, which is what Engagement::status() already reads as
     * "cancelled" (see the rollup accessor on that model). Keeping the
     * row (and its documents/payments history) intact is deliberate:
     * unlike the admin destroy() this is client-triggered, and hard-
     * deleting a client's own order history on a support/audit trail
     * isn't something a client action should be able to do.
     *
     * Only allowed while nothing has been paid yet — once any
     * ServiceOrder under the engagement is paid, this becomes a refund/
     * support conversation instead of a self-service cancel.
     */
    public function destroy(Engagement $engagement): RedirectResponse
    {
        $this->authorizeOwner($engagement);

        abort_if(
            $engagement->paid || $engagement->serviceOrders()->where('paid', true)->exists(),
            422,
            'This order has a payment on it — contact support to cancel it.'
        );

        abort_if(
            $engagement->status === 'cancelled',
            422,
            'This order is already cancelled.'
        );

        $engagement->serviceOrders()
            ->where('status', '!=', 'cancelled')
            ->update(['status' => 'cancelled']);

        return redirect()
            ->route('portal.business-registration.index')
            ->with('status', 'Order cancelled.');
    }

    /**
     * Re-checks the name-search step server-side rather than trusting the
     * wizard's "it was available" state on its own — a client could
     * otherwise edit the form and submit any name. Returns
     * ['proposed_name' => ?string, 'cac_name_search_id' => ?int] — both
     * null for a package whose service_type doesn't map to a CAC entity
     * type (reservation, tin_vat — see NAME_SEARCH_ENTITY_TYPES), where
     * the step is skipped entirely.
     *
     * Two ways to satisfy this step, matching the wizard's "do you
     * already have a name, or want to check availability" choice:
     *   - has_own_name: true — the client already owns/reserved this
     *     name elsewhere. We trust proposed_name as typed (min length
     *     only) and record no cac_name_search_id — there's no search to
     *     verify against. Deliberately unverified, same trust level as
     *     the free-text intake answers on the service track.
     *   - otherwise — the normal path: aborts with 422 if the package
     *     DOES require a name search but the submitted search record is
     *     missing, doesn't belong to this user, doesn't match the
     *     submitted name/entity type, wasn't a successful "available"
     *     result, or is too old to still be trusted (the name could have
     *     been taken by someone else in the meantime).
     */
    protected function verifyNameSearch(Request $request, Package $package, array $validated): array
    {
        $entityType = Package::NAME_SEARCH_ENTITY_TYPES[$package->service_type] ?? null;

        if ($entityType === null) {
            return ['proposed_name' => null, 'cac_name_search_id' => null];
        }

        if ($validated['has_own_name'] ?? false) {
            $request->validate([
                'proposed_name' => ['required', 'string', 'min:3', 'max:255'],
            ]);

            return ['proposed_name' => $validated['proposed_name'], 'cac_name_search_id' => null];
        }

        $request->validate([
            'proposed_name' => ['required', 'string', 'min:3', 'max:255'],
            'cac_name_search_id' => ['required', 'integer', Rule::exists('cac_name_searches', 'id')],
        ]);

        $nameSearch = CacNameSearch::query()
            ->where('id', $validated['cac_name_search_id'])
            ->where('user_id', $request->user()->id)
            ->where('entity_type', $entityType)
            ->where('succeeded', true)
            ->where('available', true)
            ->where('created_at', '>=', now()->subHours(2))
            ->first();

        abort_if(
            $nameSearch === null,
            422,
            'We couldn\'t confirm that name-availability check — please re-run the search and try again.'
        );

        abort_unless(
            $this->normalizeName($nameSearch->name) === $this->normalizeName($validated['proposed_name']),
            422,
            'The confirmed name doesn\'t match your availability check — please re-run the search.'
        );

        return ['proposed_name' => $nameSearch->name, 'cac_name_search_id' => $nameSearch->id];
    }

    /**
     * Same idea as verifyNameSearch(), for the domain-search step
     * (Package::DOMAIN_SEARCH_SERVICE_TYPES — now 'domain_registration',
     * not 'branding').
     * Returns ['proposed_domain' => ?string, 'domain_name_search_id' => ?int],
     * both null for any package that doesn't need a domain check, so it's
     * always safe to call alongside verifyNameSearch() — a package only
     * ever needs one of the two.
     *
     * Same has_own_domain bypass as verifyNameSearch() above: a client
     * who already owns the domain types it in directly instead of
     * running a fresh availability check.
     */
    protected function verifyDomainSearch(Request $request, Package $package, array $validated): array
    {
        if (! in_array($package->service_type, Package::DOMAIN_SEARCH_SERVICE_TYPES, true)) {
            return ['proposed_domain' => null, 'domain_name_search_id' => null];
        }

        if ($validated['has_own_domain'] ?? false) {
            $request->validate([
                'proposed_domain' => ['required', 'string', 'min:4', 'max:255'],
            ]);

            return ['proposed_domain' => $validated['proposed_domain'], 'domain_name_search_id' => null];
        }

        $request->validate([
            'proposed_domain' => ['required', 'string', 'min:4', 'max:255'],
            'domain_name_search_id' => ['required', 'integer', Rule::exists('domain_name_searches', 'id')],
        ]);

        $domainSearch = DomainNameSearch::query()
            ->where('id', $validated['domain_name_search_id'])
            ->where('user_id', $request->user()->id)
            ->where('succeeded', true)
            ->where('available', true)
            ->where('created_at', '>=', now()->subHours(2))
            ->first();

        abort_if(
            $domainSearch === null,
            422,
            'We couldn\'t confirm that domain-availability check — please re-run the search and try again.'
        );

        abort_unless(
            mb_strtolower(trim($domainSearch->domain)) === mb_strtolower(trim($validated['proposed_domain'])),
            422,
            'The confirmed domain doesn\'t match your availability check — please re-run the search.'
        );

        return ['proposed_domain' => $domainSearch->domain, 'domain_name_search_id' => $domainSearch->id];
    }

    protected function normalizeName(string $value): string
    {
        return preg_replace('/\s+/', ' ', mb_strtolower(trim($value)));
    }

    /** Blocks viewing another client's engagement via URL guessing on the bound id. */
    protected function authorizeOwner(Engagement $engagement): void
    {
        abort_unless($engagement->client_id === request()->user()->client->id, 403);
    }
}