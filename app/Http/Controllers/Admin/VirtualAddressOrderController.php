<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\VirtualAddressOrder;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class VirtualAddressOrderController extends Controller
{
    public function index(Request $request): Response
    {
        $orders = VirtualAddressOrder::query()
            ->with(['client:id,name', 'package:id,name'])
            ->when($request->string('status')->toString(), fn ($q, $status) =>
                $q->where('status', $status)
            )
            ->orderBy('end_date') 
            ->paginate(20)
            ->withQueryString();

        return Inertia::render('admin/virtual-address/Index', [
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
            'address_line' => ['required', 'string', 'max:255'],
            'city' => ['required', 'string', 'max:120'],
            'state' => ['required', 'string', 'max:120'],
            'mail_forwarding_enabled' => ['boolean'],
            'auto_renew' => ['boolean'],
        ]);

        $package = \App\Models\Package::findOrFail($validated['package_id']);

        VirtualAddressOrder::create([
            ...$validated,
            'status' => 'pending_payment',
            'amount' => $package->price,
            'paid' => false,
        ]);

        return back()->with('status', 'Virtual address order created.');
    }

    public function update(Request $request, VirtualAddressOrder $virtualAddressOrder): \Illuminate\Http\RedirectResponse
    {
        $validated = $request->validate([
            'status' => ['sometimes', 'in:pending_payment,active,expiring_soon,expired,cancelled'],
            'start_date' => ['sometimes', 'date'],
            'end_date' => ['sometimes', 'date'],
            'auto_renew' => ['sometimes', 'boolean'],
            'mail_forwarding_enabled' => ['sometimes', 'boolean'],
        ]);

        $virtualAddressOrder->update($validated);

        return back()->with('status', 'Virtual address order updated.');
    }

    /**
     * "Renew" action — extends end_date by the package's billing cycle and
     * reactivates the order.
     */
    public function renew(VirtualAddressOrder $virtualAddressOrder): \Illuminate\Http\RedirectResponse
    {
        $months = match ($virtualAddressOrder->package?->billing_cycle) {
            'monthly' => 1,
            'quarterly' => 3,
            'annual' => 12,
            default => 12,
        };

        $virtualAddressOrder->update([
            'end_date' => now()->max($virtualAddressOrder->end_date)->addMonths($months),
            'status' => 'active',
        ]);

        return back()->with('status', 'Virtual address renewed.');
    }

    public function destroy(VirtualAddressOrder $virtualAddressOrder): \Illuminate\Http\RedirectResponse
    {
        $virtualAddressOrder->delete();

        return back()->with('status', 'Virtual address order removed.');
    }
}
