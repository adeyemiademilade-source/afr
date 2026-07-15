<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\BrandingOrder;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class BrandingOrderController extends Controller
{
    public function index(Request $request): Response
    {
        $orders = BrandingOrder::query()
            ->with(['client:id,name', 'advisor.user:id,name', 'package:id,name'])
            ->when($request->string('status')->toString(), fn ($q, $status) =>
                $q->where('status', $status)
            )
            ->latest()
            ->paginate(20)
            ->withQueryString();

        return Inertia::render('admin/branding-orders/Index', [
            'orders' => $orders,
            'filters' => $request->only(['status']),
        ]);
    }

    public function store(Request $request): \Illuminate\Http\RedirectResponse
    {
        $validated = $request->validate([
            'client_id' => ['required', 'exists:clients,id'],
            'engagement_id' => ['nullable', 'exists:engagements,id'],
            'package_id' => ['required', 'exists:packages,id'],
            'brief' => ['nullable', 'string'],
            'due_date' => ['nullable', 'date'],
        ]);

        $package = \App\Models\Package::findOrFail($validated['package_id']);

        BrandingOrder::create([
            ...$validated,
            'status' => 'pending_payment',
            'amount' => $package->price,
            'paid' => false,
            'revisions_included' => 2,
            'revisions_used' => 0,
        ]);

        return back()->with('status', 'Branding order created.');
    }

    public function update(Request $request, BrandingOrder $brandingOrder): \Illuminate\Http\RedirectResponse
    {
        $validated = $request->validate([
            'status' => ['sometimes', 'in:pending_payment,in_progress,in_review,revision_requested,approved,delivered,cancelled'],
            'advisor_id' => ['sometimes', 'nullable', 'exists:advisors,id'],
            'notes' => ['sometimes', 'nullable', 'string'],
        ]);

        if (($validated['status'] ?? null) === 'revision_requested') {
            $brandingOrder->increment('revisions_used');
        }

        if (($validated['status'] ?? null) === 'delivered' && ! $brandingOrder->delivered_at) {
            $validated['delivered_at'] = now();
        }

        $brandingOrder->update($validated);

        return back()->with('status', 'Branding order updated.');
    }

    public function destroy(BrandingOrder $brandingOrder): \Illuminate\Http\RedirectResponse
    {
        $brandingOrder->delete();

        return back()->with('status', 'Branding order removed.');
    }
}
