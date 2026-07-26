<?php

namespace App\Http\Controllers\Client;

use App\Http\Controllers\Controller;
use App\Models\DigitalMarketingOrder;
use App\Models\Package;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Client-facing slice of Admin\DigitalMarketingOrderController: create +
 * view only — status transitions and advisor assignment stay admin/staff
 * -only. Vendor assignment (JobAssignment) is deliberately NOT queried
 * or exposed here — vendors are internal, only the client's own advisor
 * is shown as their point of contact.
 */
class DigitalMarketingOrderController extends Controller
{
    public function index(Request $request): Response
    {
        $client = $request->user()->client;
        abort_unless($client, 403, 'No client profile found for this account.');

        $orders = DigitalMarketingOrder::query()
            ->where('client_id', $client->id)
            ->with(['package:id,name,billing_cycle', 'advisor.user:id,name', 'engagement:id,reference'])
            ->latest()
            ->paginate(10)
            ->withQueryString();

        return Inertia::render('client/digital-marketing/Index', [
            'orders' => $orders,
            'packages' => Package::active()
                ->where('service_type', 'digital_marketing')
                ->orderBy('sort_order')
                ->get(['id', 'name', 'price', 'billing_cycle']),
            'engagements' => $client->engagements()
                ->whereNotIn('status', ['completed', 'cancelled'])
                ->get(['id', 'reference']),
        ]);
    }

    public function show(Request $request, DigitalMarketingOrder $digitalMarketingOrder): Response
    {
        $client = $request->user()->client;
        abort_unless($client, 403, 'No client profile found for this account.');
        abort_unless($digitalMarketingOrder->client_id === $client->id, 403);

        $digitalMarketingOrder->load(['package', 'advisor.user:id,name', 'engagement:id,reference', 'payments']);

        return Inertia::render('client/digital-marketing/Show', [
            'order' => $digitalMarketingOrder,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $client = $request->user()->client;
        abort_unless($client, 403, 'No client profile found for this account.');

        $validated = $request->validate([
            'package_id' => ['required', Rule::exists('packages', 'id')->where('is_active', true)],
            'engagement_id' => ['nullable', Rule::exists('engagements', 'id')->where('client_id', $client->id)],
            'scope' => ['nullable', 'string'],
        ]);

        $package = Package::findOrFail($validated['package_id']);

        abort_unless($package->service_type === 'digital_marketing', 422, 'That package is not a digital marketing package.');

        DigitalMarketingOrder::create([
            'client_id' => $client->id,
            'engagement_id' => $validated['engagement_id'] ?? null,
            'package_id' => $package->id,
            'scope' => $validated['scope'] ?? null,
            'status' => 'pending_payment',
            'amount' => $package->price,
            'paid' => false,
            'start_date' => now(),
            'end_date' => $package->billing_cycle === 'one_time' ? null : now()->addMonth(),
        ]);

        return back()->with('status', 'Digital marketing order submitted.');
    }
}