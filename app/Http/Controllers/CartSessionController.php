<?php

namespace App\Http\Controllers;

use App\Models\Package;
use App\Models\Service;
use App\Support\SessionCart;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * Public (guest-friendly, no auth) endpoints that mutate the session
 * cart — see App\Support\SessionCart and resources/js/lib/cart.js, which
 * calls these. Every response returns the resulting cart so the client
 * can adopt the server's version as the source of truth. Checkout is the
 * only step that needs an account (Client\CartController::checkout()).
 *
 * NAME / DOMAIN CHECKS — a service or package that needs a CAC business-
 * name check or a domain-availability check is only accepted into the
 * cart together with that check (a verified search row, or — where
 * allowed — "I already have one"). Otherwise the endpoint answers 422 and
 * the cart is untouched. The UI gates before calling (see
 * components/client/cart-search-gate.tsx); this is the server-side rule
 * that holds regardless of what the browser sends.
 */
class CartSessionController extends Controller
{
    public function show(): JsonResponse
    {
        return $this->cart();
    }

    public function addService(Request $request): JsonResponse
    {
        $data = $request->validate([
            'service_id' => ['required', 'integer', Rule::exists('services', 'id')->where('is_active', true)],
            'domain' => ['nullable', 'string', 'max:255', 'regex:/^[A-Za-z0-9][A-Za-z0-9.\-]*\.[A-Za-z]{2,}$/'],
            'domain_search_id' => ['nullable', 'integer'],
            'has_own_domain' => ['nullable', 'boolean'],
            'name' => ['nullable', 'string', 'min:3', 'max:255'],
            'name_search_id' => ['nullable', 'integer'],
            'has_own_name' => ['nullable', 'boolean'],
        ]);

        $service = Service::with('serviceType:id,name,slug,intake_schema')->findOrFail($data['service_id']);
        $requirements = SessionCart::requirementsForService($service);

        $checks = $this->checksFor($requirements, $data);

        if ($failure = $this->failure($requirements, $checks)) {
            return $failure;
        }

        SessionCart::addService($service->id, $checks['domain'], $checks['name']);

        return $this->cart();
    }

    public function removeService(int $service): JsonResponse
    {
        SessionCart::removeService($service);

        return $this->cart();
    }

    public function setPackage(Request $request): JsonResponse
    {
        $data = $request->validate([
            'package_id' => ['required', 'integer', Rule::exists('packages', 'id')->where('is_active', true)],
            'domain' => ['nullable', 'string', 'max:255', 'regex:/^[A-Za-z0-9][A-Za-z0-9.\-]*\.[A-Za-z]{2,}$/'],
            'domain_search_id' => ['nullable', 'integer'],
            'has_own_domain' => ['nullable', 'boolean'],
            'name' => ['nullable', 'string', 'min:3', 'max:255'],
            'name_search_id' => ['nullable', 'integer'],
            'has_own_name' => ['nullable', 'boolean'],
        ]);

        $package = Package::findOrFail($data['package_id']);
        $requirements = SessionCart::requirementsForPackage($package);

        $checks = $this->checksFor($requirements, $data);

        if ($failure = $this->failure($requirements, $checks)) {
            return $failure;
        }

        // A package with no name check of its own (e.g. a bundle that includes
        // a company-registration service) still carries a name the visitor
        // already proved available — the homepage search hands it over — so it
        // reaches the order and nobody is asked for it again. Optional: an
        // unverifiable name is simply not carried.
        if ($checks['name'] === null && $requirements['name'] === null && ! empty($data['name']) && ! empty($data['name_search_id'])) {
            $checks['name'] = SessionCart::verifiedName($data['name'], (int) $data['name_search_id'], null);
        }

        SessionCart::setPackage($package->id, $checks['domain'], $checks['name']);

        return $this->cart();
    }

    public function clearPackage(): JsonResponse
    {
        SessionCart::clearPackage();

        return $this->cart();
    }

    public function clear(): JsonResponse
    {
        SessionCart::clear();

        return $this->cart();
    }

    /**
     * One-time import of a cart an earlier version kept in the browser's
     * localStorage (cart.js calls this once, then deletes the local
     * copy). Merges into whatever the session already holds and silently
     * skips ids that are no longer active — and items that need a name or
     * domain check, since a legacy cart can't carry one (the visitor adds
     * those again from their page, where the check is collected).
     */
    public function import(Request $request): JsonResponse
    {
        $data = $request->validate([
            'service_ids' => ['nullable', 'array'],
            'service_ids.*' => ['integer', Rule::exists('services', 'id')->where('is_active', true)],
            'package_id' => ['nullable', 'integer', Rule::exists('packages', 'id')->where('is_active', true)],
        ]);

        $services = Service::with('serviceType:id,name,slug,intake_schema')
            ->whereIn('id', $data['service_ids'] ?? [])
            ->get();

        foreach ($services as $service) {
            if (! SessionCart::requiresAnyCheck(SessionCart::requirementsForService($service))) {
                SessionCart::addService($service->id);
            }
        }

        if (! empty($data['package_id']) && SessionCart::packageId() === null) {
            $package = Package::find($data['package_id']);

            if ($package && ! SessionCart::requiresAnyCheck(SessionCart::requirementsForPackage($package))) {
                SessionCart::setPackage($package->id);
            }
        }

        return $this->cart();
    }

    /**
     * Builds the verified domain / name checks the request carries, for
     * only the checks this item actually requires. A null means "required
     * but not (validly) supplied" and is turned into a 422 by failure().
     *
     * @param  array{domain: bool, name: string|null, own_allowed: bool}  $requirements
     * @return array{domain: array<string,mixed>|null, name: array<string,mixed>|null}
     */
    private function checksFor(array $requirements, array $data): array
    {
        return [
            'domain' => $requirements['domain']
                ? SessionCart::verifiedDomain(
                    $data['domain'] ?? null,
                    isset($data['domain_search_id']) ? (int) $data['domain_search_id'] : null,
                    $requirements['own_allowed'] && ! empty($data['has_own_domain']),
                )
                : null,
            'name' => $requirements['name'] !== null
                ? SessionCart::verifiedName(
                    $data['name'] ?? null,
                    isset($data['name_search_id']) ? (int) $data['name_search_id'] : null,
                    $requirements['name'],
                    $requirements['own_allowed'] && ! empty($data['has_own_name']),
                )
                : null,
        ];
    }

    private function failure(array $requirements, array $checks): ?JsonResponse
    {
        $missing = [];

        if ($requirements['domain'] && $checks['domain'] === null) {
            $missing['domain'] = $requirements['own_allowed']
                ? 'Check that a domain name is available (or confirm you already own one) before adding this to your cart.'
                : 'Check that a domain name is available before adding this to your cart.';
        }

        if ($requirements['name'] !== null && $checks['name'] === null) {
            $missing['name'] = 'Check that your business name is available (or confirm you already have one) before adding this to your cart.';
        }

        if ($missing === []) {
            return null;
        }

        return response()->json([
            'message' => reset($missing),
            'errors' => $missing,
            'requires' => ['domain' => $requirements['domain'], 'name' => $requirements['name']],
        ], 422);
    }

    private function cart(): JsonResponse
    {
        return response()->json(['cart' => SessionCart::get()]);
    }
}