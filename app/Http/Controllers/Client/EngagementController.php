<?php

namespace App\Http\Controllers\Client;

use App\Http\Controllers\Controller;
use App\Models\Engagement;
use App\Models\Package;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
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
     * Package::service_type values sold through THIS module. Branding /
     * virtual_address / digital_marketing packages are bought through
     * their own client-portal modules, not this form.
     */
    protected array $businessRegServiceTypes = [
        'business_name', 'private_ltd', 'plc', 'llp',
        'ngo_trustee', 'trademark', 'reservation', 'tin_vat',
    ];

    public function index(Request $request): Response
    {
        $client = $request->user()->client;

        $engagements = Engagement::query()
            ->where('client_id', $client->id)
            ->with(['package:id,name,service_type,price,billing_cycle', 'advisor.user:id,name'])
            ->withCount('documents')
            ->with(['payments' => fn ($q) => $q->latest()->limit(1)])
            ->latest()
            ->paginate(10)
            ->withQueryString();

        return Inertia::render('client/business-registration/Index', [
            'engagements' => $engagements,
            'packages' => Package::active()
                ->whereIn('service_type', $this->businessRegServiceTypes)
                ->orderBy('sort_order')
                ->get(['id', 'name', 'service_type', 'price', 'billing_cycle', 'turnaround_estimate']),
        ]);
    }

    public function show(Engagement $engagement): Response
    {
        $this->authorizeOwner($engagement);

        $engagement->load(['package', 'advisor.user:id,name', 'documents', 'payments', 'complianceObligations']);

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
        ]);

        $package = Package::findOrFail($validated['package_id']);

        abort_unless(
            in_array($package->service_type, $this->businessRegServiceTypes, true),
            422,
            'That package is not a business registration package.'
        );

        // CHANGED: capture the created row and redirect straight to its
        // show page (same pattern as Client\ServiceOrderController::store()
        // redirecting to portal.services.show), instead of back(). This is
        // what the client order wizard's review step needs — submitting a
        // business-registration order should land the client on the page
        // that has the DocumentUploader, not back on the wizard/catalog.
        $engagement = Engagement::create([
            'client_id' => $client->id,
            'package_id' => $package->id,
            'notes' => $validated['notes'] ?? null,
            'status' => 'draft',
            'sla_status' => 'on_track',
            'amount' => $package->price,
            'paid' => false,
            'documents_required' => 0, // advisor sets the real count once they scope the case
            'documents_uploaded' => 0,
        ]);

        // ASSUMPTION: route name is portal.business-registration.show,
        // mirroring portal.business-registration.store/.index already
        // referenced in the handoff. Confirm against routes/client.php.
        return redirect()
            ->route('portal.business-registration.show', $engagement)
            ->with('status', 'Registration order submitted.');
    }

    /** Blocks viewing another client's engagement via URL guessing on the bound id. */
    protected function authorizeOwner(Engagement $engagement): void
    {
        abort_unless($engagement->client_id === request()->user()->client->id, 403);
    }
}