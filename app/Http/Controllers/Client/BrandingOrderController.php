<?php

namespace App\Http\Controllers\Client;

use App\Http\Controllers\Controller;
use App\Models\BrandingOrder;
use App\Models\Package;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Client-facing slice of Admin\BrandingOrderController: create + view
 * only. Status transitions (in_progress, revision_requested, approved,
 * delivered, etc.) stay admin/staff-only. Vendor assignment is
 * deliberately NOT queried or exposed here — vendors are internal;
 * the client's own advisor is the visible point of contact.
 */
class BrandingOrderController extends Controller
{
    public function index(Request $request): Response
    {
        $client = $request->user()->client;
        abort_unless($client, 403, 'No client profile found for this account.');

        $orders = BrandingOrder::query()
            ->where('client_id', $client->id)
            ->with(['package:id,name', 'engagement:id,reference'])
            ->latest()
            ->paginate(10)
            ->withQueryString();

        return Inertia::render('client/branding-orders/Index', [
            'orders' => $orders,
            'packages' => Package::active()->ofType('branding')
                ->orderBy('sort_order')
                ->get(['id', 'name', 'price', 'turnaround_estimate']),
            'engagements' => $client->engagements()
                ->whereNotIn('status', ['completed', 'cancelled'])
                ->get(['id', 'reference']),
        ]);
    }

    public function show(Request $request, BrandingOrder $brandingOrder): Response
    {
        $client = $request->user()->client;
        abort_unless($client, 403, 'No client profile found for this account.');
        abort_unless($brandingOrder->client_id === $client->id, 403);

        $brandingOrder->load(['package', 'advisor.user:id,name', 'engagement:id,reference', 'payments']);

        return Inertia::render('client/branding-orders/Show', [
            'order' => $brandingOrder,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $client = $request->user()->client;
        abort_unless($client, 403, 'No client profile found for this account.');

        $validated = $request->validate([
            'package_id' => ['required', Rule::exists('packages', 'id')->where('is_active', true)],
            'engagement_id' => ['nullable', Rule::exists('engagements', 'id')->where('client_id', $client->id)],
            'brief' => ['nullable', 'string'],
            'due_date' => ['nullable', 'date', 'after:today'],
        ]);

        $package = Package::findOrFail($validated['package_id']);

        abort_unless($package->service_type === 'branding', 422, 'That package is not a branding package.');

        BrandingOrder::create([
            'client_id' => $client->id,
            'engagement_id' => $validated['engagement_id'] ?? null,
            'package_id' => $package->id,
            'brief' => $validated['brief'] ?? null,
            'due_date' => $validated['due_date'] ?? null,
            'status' => 'pending_payment',
            'amount' => $package->price,
            'paid' => false,
            'revisions_included' => 2,
            'revisions_used' => 0,
        ]);

        return back()->with('status', 'Branding order submitted.');
    }
}