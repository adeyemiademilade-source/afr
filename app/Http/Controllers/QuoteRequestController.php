<?php

namespace App\Http\Controllers;

use App\Models\QuoteRequest;
use App\Models\Service;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

/**
 * Public/guest endpoint for the "Services marketplace" section of
 * /packages — a client or visitor selects one or more a-la-carte
 * services and, optionally, answers each one's own intake_questions,
 * then asks for a custom quote instead of ordering outright (some of
 * what's selected may need staff assessment before it can even be
 * priced — see Service::hasFixedPrice()). No auth required, same
 * policy as cac-name-search/domain-name-search above: nothing is
 * provisioned here, it's a lead for staff to review
 * (Admin\QuoteRequestController), not an order.
 */
class QuoteRequestController extends Controller
{
    public function store(Request $request): RedirectResponse
    {
        $user = $request->user();

        // Authenticated clients already have a name/email on the
        // account — only require the guest fields when there's no
        // logged-in user to fall back to below.
        $validated = $request->validate([
            'services' => ['required', 'array', 'min:1'],
            'services.*.service_id' => ['required', 'integer', 'exists:services,id'],
            'services.*.answers' => ['nullable', 'array'],
            'name' => [$user ? 'nullable' : 'required', 'string', 'max:255'],
            'email' => [$user ? 'nullable' : 'required', 'email', 'max:255'],
            'phone' => ['nullable', 'string', 'max:32'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ]);

        $client = $user?->client;

        // Snapshot each selected service's name/price at request time —
        // see the migration's doc comment on why this isn't a live join.
        $services = Service::whereIn('id', collect($validated['services'])->pluck('service_id'))
            ->get(['id', 'name', 'price'])
            ->keyBy('id');

        $lineItems = collect($validated['services'])
            ->map(function (array $row) use ($services) {
                $service = $services->get($row['service_id']);

                return $service ? [
                    'service_id' => $service->id,
                    'name' => $service->name,
                    'price' => $service->price,
                    'answers' => $row['answers'] ?? [],
                ] : null;
            })
            ->filter()
            ->values()
            ->all();

        QuoteRequest::create([
            'client_id' => $client?->id,
            'name' => $user?->name ?? $validated['name'],
            'email' => $user?->email ?? $validated['email'],
            'phone' => $validated['phone'] ?? null,
            'services' => $lineItems,
            'notes' => $validated['notes'] ?? null,
            'status' => QuoteRequest::STATUS_PENDING,
        ]);

        return back()->with('success', "Thanks — we've received your request and will be in touch within one business day.");
    }
}
