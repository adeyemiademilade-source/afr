<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Advisor;
use App\Models\Client;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class ClientController extends Controller
{
    public function index(Request $request): Response
    {
        $clients = Client::query()
            ->withCount('engagements')
            ->with('advisor.user:id,name')
            ->when($request->string('search')->toString(), fn ($q, $search) =>
                $q->where('name', 'like', "%{$search}%")->orWhere('email', 'like', "%{$search}%")
            )
            ->when($request->string('kyc_status')->toString(), fn ($q, $status) =>
                $q->where('kyc_status', $status)
            )
            ->latest()
            ->paginate(20)
            ->withQueryString();

        return Inertia::render('admin/clients/Index', [
            'clients' => $clients,
            'filters' => $request->only(['search', 'kyc_status']),
            'advisors' => Advisor::with('user:id,name')->get(['id', 'user_id', 'title']),
        ]);
    }

    public function show(Client $client): Response
    {
        $client->load(['engagements.package', 'documents', 'payments', 'complianceObligations', 'advisor.user:id,name']);

        return Inertia::render('admin/clients/Show', [
            'client' => $client,
            'advisors' => Advisor::with('user:id,name')->get(['id', 'user_id', 'title']),
        ]);
    }

    public function update(Request $request, Client $client): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:255'],
            'phone' => ['sometimes', 'nullable', 'string', 'max:30'],
            'location' => ['sometimes', 'nullable', 'string', 'max:120'],
            'kyc_status' => ['sometimes', 'in:pending,submitted,verified,rejected'],
        ]);

        $client->update($validated);

        return back()->with('status', 'Client updated.');
    }

    /**
     * Assigns (or clears) the client's primary advisor — the point of
     * contact shown on the client-portal advisor/chat page. Separate
     * from the per-order advisor_id fields on Engagement/BrandingOrder/
     * etc., which govern who does the work on a specific order.
     */
    public function assignAdvisor(Request $request, Client $client): RedirectResponse
    {
        $validated = $request->validate([
            'advisor_id' => ['nullable', 'exists:advisors,id'],
        ]);

        // Unassigning (null) is always allowed; assigning to an advisor
        // requires their profile to be verified first — mirrors the
        // vendor verification guard in JobAssignmentController::store.
        if ($validated['advisor_id'] ?? null) {
            $advisor = Advisor::findOrFail($validated['advisor_id']);

            abort_if(
                $advisor->verification_status !== 'verified',
                422,
                'This advisor cannot be assigned clients yet, pending a review of their profile.'
            );
        }

        $client->update(['advisor_id' => $validated['advisor_id'] ?? null]);

        return back()->with('status', 'Advisor assignment updated.');
    }

    public function destroy(Client $client): RedirectResponse
    {
        $client->delete();

        return back()->with('status', 'Client removed.');
    }
}