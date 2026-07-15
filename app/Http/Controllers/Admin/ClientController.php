<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Client;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ClientController extends Controller
{
    public function index(Request $request): Response
    {
        $clients = Client::query()
            ->withCount('engagements')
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
        ]);
    }

    public function show(Client $client): Response
    {
        $client->load(['engagements.package', 'documents', 'payments', 'complianceObligations']);

        return Inertia::render('admin/clients/Show', [
            'client' => $client,
        ]);
    }

    public function update(Request $request, Client $client): \Illuminate\Http\RedirectResponse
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

    public function destroy(Client $client): \Illuminate\Http\RedirectResponse
    {
        $client->delete();

        return back()->with('status', 'Client removed.');
    }
}
