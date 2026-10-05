<?php

namespace App\Support;

use App\Models\Engagement;
use App\Models\Service;
use App\Models\ServiceType;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * "You might also need" services offered on the post-payment cart intake
 * page (Client\CartController::intake()), bought and processed together
 * with the order they're added to — see CartController::storeIntake() and
 * Payment::markSuccessful().
 *
 * Relevance is scored from two signals, both derived from the catalogue so
 * there is nothing extra for admins to maintain:
 *   1. Co-occurrence — the candidate is bundled in a package that also
 *      bundles something this order already contains (package_service).
 *   2. Complementary types — COMPLEMENTS below, e.g. a company
 *      registration pairs with TIN/VAT, corporate secretarial, accounting.
 *
 * Only services that can be charged right now are offered: active, priced
 * (quote-only ones need a quote request instead), not already part of
 * this Engagement, and not the standalone domain service (its price
 * depends on a domain availability check the cart does up front).
 */
class AddonSuggestions
{
    /** ServiceType.slug => slugs of types that usually go with it, most relevant first. */
    public const COMPLEMENTS = [
        'business-name' => ['tin-vat', 'corporate-banking', 'branding', 'domain-hosting', 'accounting', 'virtual-address', 'trademark'],
        'private-limited-company' => ['tin-vat', 'corporate-secretarial', 'corporate-banking', 'accounting', 'branding', 'domain-hosting', 'virtual-address', 'trademark'],
        'public-limited-company' => ['corporate-secretarial', 'tin-vat', 'accounting', 'corporate-banking', 'compliance-license-regulatory'],
        'limited-liability-partnership' => ['tin-vat', 'corporate-secretarial', 'accounting', 'corporate-banking'],
        'incorporated-trustees-ngo' => ['tin-vat', 'corporate-secretarial', 'accounting', 'compliance-license-regulatory'],
        'name-reservation' => ['business-name', 'private-limited-company', 'trademark'],
        'trademark' => ['intellectual-property-protection', 'branding', 'domain-hosting'],
        'tin-vat' => ['accounting', 'tax-advisory-regularization', 'corporate-secretarial'],
        'branding' => ['domain-hosting', 'digital-marketing', 'trademark'],
        'domain-hosting' => ['digital-marketing', 'branding', 'data-protection-governance'],
        'digital-marketing' => ['branding', 'domain-hosting'],
        'virtual-address' => ['corporate-secretarial', 'corporate-banking', 'tin-vat'],
        'accounting' => ['tax-advisory-regularization', 'hr-operations', 'corporate-secretarial'],
        'corporate-secretarial' => ['compliance-license-regulatory', 'accounting', 'tax-advisory-regularization'],
        'tax-advisory-regularization' => ['accounting', 'compliance-license-regulatory'],
        'corporate-banking' => ['tin-vat', 'accounting'],
        'intellectual-property-protection' => ['trademark', 'branding'],
        'export-licence' => ['free-trade-enterprise', 'compliance-license-regulatory', 'tin-vat'],
        'free-trade-enterprise' => ['export-licence', 'compliance-license-regulatory'],
    ];

    /**
     * Every service this Engagement could still buy as an add-on, keyed by
     * id (unranked). Also the server-side whitelist checked at purchase
     * time, so a posted id can't add anything outside it.
     *
     * @return Collection<int, Service>
     */
    public static function eligible(Engagement $engagement): Collection
    {
        $owned = $engagement->serviceOrders()
            ->where('status', '!=', 'cancelled')
            ->pluck('service_id')
            ->filter()
            ->all();

        return Service::query()
            ->with('serviceType:id,name,slug,intake_schema')
            ->where('is_active', true)
            ->whereNotNull('price')
            ->where('slug', '!=', Service::DOMAIN_ONLY_SLUG)
            ->whereNotIn('id', $owned)
            ->whereHas('serviceType', fn ($q) => $q->where('is_active', true))
            ->get()
            ->keyBy('id');
    }

    /**
     * @return array<int, array{id: int, name: string, description: ?string, price: float, type: ?string, reason: string}>
     */
    public static function for(Engagement $engagement, int $limit = 6): array
    {
        $candidates = self::eligible($engagement);

        if ($candidates->isEmpty()) {
            return [];
        }

        $ownedServiceIds = $engagement->serviceOrders()
            ->where('status', '!=', 'cancelled')
            ->pluck('service_id')
            ->filter()
            ->all();

        // slug => display name of the types already in this order.
        $ownedTypes = ServiceType::query()
            ->whereIn('id', Service::whereIn('id', $ownedServiceIds)->pluck('service_type_id'))
            ->pluck('name', 'slug')
            ->all();

        // How many packages each candidate shares with something already owned.
        $cooccurrence = collect();
        if ($ownedServiceIds !== []) {
            $packageIds = DB::table('package_service')->whereIn('service_id', $ownedServiceIds)->pluck('package_id')->unique();

            if ($packageIds->isNotEmpty()) {
                $cooccurrence = DB::table('package_service')
                    ->whereIn('package_id', $packageIds)
                    ->whereIn('service_id', $candidates->keys())
                    ->select('service_id', DB::raw('count(distinct package_id) as c'))
                    ->groupBy('service_id')
                    ->pluck('c', 'service_id');
            }
        }

        $scored = $candidates->map(function (Service $service) use ($ownedTypes, $cooccurrence) {
            $score = 0.0;
            $reason = null;
            $slug = $service->serviceType?->slug;

            foreach (array_keys($ownedTypes) as $ownedSlug) {
                $position = array_search($slug, self::COMPLEMENTS[$ownedSlug] ?? [], true);

                if ($position !== false) {
                    $score = max($score, 4 + (10 - $position) / 10);
                    $reason ??= 'Pairs well with your ' . strtolower($ownedTypes[$ownedSlug]) . ' order';
                }
            }

            $shared = (int) ($cooccurrence[$service->id] ?? 0);
            if ($shared > 0) {
                $score += min($shared, 3) * 2;
                $reason = 'Often bought together with what\'s in your order';
            }

            return ['service' => $service, 'score' => $score, 'reason' => $reason];
        })
            ->filter(fn (array $row) => $row['score'] > 0)
            ->sortByDesc(fn (array $row) => [$row['score'], -1 * ($row['service']->sort_order ?? 0)])
            ->take($limit);

        return $scored->map(fn (array $row) => [
            'id' => $row['service']->id,
            'name' => $row['service']->name,
            'description' => $row['service']->description,
            'price' => (float) $row['service']->price,
            'type' => $row['service']->serviceType?->name,
            'reason' => $row['reason'],
        ])->values()->all();
    }
}
