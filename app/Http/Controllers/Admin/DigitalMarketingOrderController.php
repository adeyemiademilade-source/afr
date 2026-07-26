<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\DigitalMarketingOrder;
use App\Models\JobAssignment;
use App\Models\Vendor;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DigitalMarketingOrderController extends Controller
{
    public function index(Request $request): Response
    {
        $orders = DigitalMarketingOrder::query()
            ->with(['client:id,name', 'advisor.user:id,name', 'package:id,name,billing_cycle'])
            ->when($request->string('status')->toString(), fn ($q, $status) =>
                $q->where('status', $status)
            )
            ->latest()
            ->paginate(20)
            ->withQueryString();

        $assignments = JobAssignment::where('assignable_type', DigitalMarketingOrder::class)
            ->whereIn('assignable_id', $orders->pluck('id'))
            ->with('vendor:id,name')
            ->latest()
            ->get()
            ->unique('assignable_id')
            ->keyBy('assignable_id');

        $orders->getCollection()->transform(function ($order) use ($assignments) {
            $order->vendor_assignment = $assignments->get($order->id);
            return $order;
        });

        return Inertia::render('admin/digital-marketing/Index', [
            'orders' => $orders,
            'filters' => $request->only(['status']),
            'vendors' => Vendor::where('is_active', true)->orderBy('name')->get(['id', 'name']),
        ]);
    }

    public function store(Request $request): \Illuminate\Http\RedirectResponse
    {
        $validated = $request->validate([
            'client_id' => ['required', 'exists:clients,id'],
            'engagement_id' => ['nullable', 'exists:engagements,id'],
            'package_id' => ['required', 'exists:packages,id'],
            'scope' => ['nullable', 'string'],
        ]);

        $package = \App\Models\Package::findOrFail($validated['package_id']);

        DigitalMarketingOrder::create([
            ...$validated,
            'status' => 'pending_payment',
            'amount' => $package->price,
            'paid' => false,
            'start_date' => now(),
            'end_date' => $package->billing_cycle === 'one_time' ? null : now()->addMonth(),
        ]);

        return back()->with('status', 'Digital marketing order created.');
    }

    public function update(Request $request, DigitalMarketingOrder $digitalMarketingOrder): \Illuminate\Http\RedirectResponse
    {
        $validated = $request->validate([
            'status' => ['sometimes', 'in:pending_payment,onboarding,in_progress,paused,completed,cancelled'],
            'advisor_id' => ['sometimes', 'nullable', 'exists:advisors,id'],
            'scope' => ['sometimes', 'nullable', 'string'],
            'notes' => ['sometimes', 'nullable', 'string'],
        ]);

        $digitalMarketingOrder->update($validated);

        return back()->with('status', 'Digital marketing order updated.');
    }

    public function destroy(DigitalMarketingOrder $digitalMarketingOrder): \Illuminate\Http\RedirectResponse
    {
        $digitalMarketingOrder->delete();

        return back()->with('status', 'Digital marketing order removed.');
    }
}