<?php

namespace App\Support;

use App\Models\CacNameSearch;
use App\Models\DomainNameSearch;
use App\Models\DomainTldPrice;
use App\Models\Engagement;
use App\Models\Package;
use App\Models\Service;

/**
 * The public cart, stored in the Laravel session (server-side) instead of
 * the browser's localStorage. Same shape resources/js/lib/cart.js has
 * always used — { services: [{ service_id, qty }], package_id } — so the
 * frontend code that reads it didn't have to change.
 *
 * Why the session: checkout (CartController::checkout()) now builds the
 * order from THIS, not from ids the browser posts, so the cart can't be
 * tampered with client-side; and it survives a cleared cache. Laravel
 * keeps session data across login/registration (it only regenerates the
 * id), so a guest's cart is still there after the inline auth step.
 * Logging out invalidates the session, which empties the cart — expected.
 *
 * Only ids are stored, never names/prices — prices are always resolved
 * live (cart.tsx against the shared `services`/`packages` props,
 * CartController::checkout() against the database).
 *
 * At most one package (Engagement has a single nullable package_id —
 * see cart.js's doc comment); setting a second replaces the first.
 *
 * NAME / DOMAIN CHECKS — every item that needs a CAC business-name check
 * (name_search_entity_type) or a domain-availability check
 * (needs_domain_search) must carry that check INTO the cart; the cart
 * endpoints refuse the item otherwise (see requirementsForService() /
 * requirementsForPackage()). Each carried check is
 * { name, search_id, own }:
 *   - search_id — the cac_name_searches / domain_name_searches row that
 *     proved the name was available (verified here to match exactly);
 *   - own — true when the client says they already own the name/domain
 *     (no search row; trusted as typed, same as the order wizard's
 *     "I already have one" path). Never allowed for the standalone
 *     domain-registration service — you can't register a domain you own.
 * Checkout re-verifies every carried check (CartController::checkout()),
 * so by the time the client pays, name/domain are settled and the
 * post-payment intake never has to ask for them.
 */
class SessionCart
{
    public const KEY = 'cart';

    /** @return array{services: list<array<string,mixed>>, package_id: int|null, domain: array<string,mixed>|null, name_search: array<string,mixed>|null} */
    public static function get(): array
    {
        return [
            'services' => array_map(
                fn (int $id) => array_filter(
                    [
                        'service_id' => $id,
                        'qty' => 1,
                        // Only items that needed a domain / name check carry one.
                        'domain' => self::serviceDomainWithPrice($id),
                        'name_search' => self::serviceName($id),
                    ],
                    fn ($v) => $v !== null
                ),
                self::serviceIds()
            ),
            'package_id' => self::packageId(),
            'domain' => self::domain(),
            'name_search' => self::packageName(),
        ];
    }

    /** @return list<int> */
    public static function serviceIds(): array
    {
        $ids = session(self::KEY . '.services', []);

        return array_values(array_unique(array_map('intval', is_array($ids) ? $ids : [])));
    }

    public static function packageId(): ?int
    {
        $id = session(self::KEY . '.package_id');

        return $id ? (int) $id : null;
    }

    // ------------------------------------------------------------------
    // What an item requires before it may enter the cart
    // ------------------------------------------------------------------

    /**
     * @return array{domain: bool, name: string|null, own_allowed: bool}
     *   domain — needs a domain-availability check;
     *   name — the CAC entity type to check against, or null for none;
     *   own_allowed — may the client say "I already have one" instead.
     */
    public static function requirementsForService(Service $service): array
    {
        $service->loadMissing('serviceType:id,name,slug,intake_schema');

        $isDomainOnly = $service->slug === Service::DOMAIN_ONLY_SLUG;

        return [
            'domain' => $isDomainOnly || (bool) $service->needs_domain_search,
            'name' => $service->name_search_entity_type,
            'own_allowed' => ! $isDomainOnly,
        ];
    }

    /** @return array{domain: bool, name: string|null, own_allowed: bool} */
    public static function requirementsForPackage(Package $package): array
    {
        return [
            'domain' => (bool) $package->needs_domain_search,
            'name' => $package->name_search_entity_type,
            'own_allowed' => true,
        ];
    }

    public static function requiresAnyCheck(array $requirements): bool
    {
        return $requirements['domain'] || $requirements['name'] !== null;
    }

    // ------------------------------------------------------------------
    // Services
    // ------------------------------------------------------------------

    /**
     * Adding a service again with a check replaces the one it carried.
     *
     * @param  array{name:string, search_id:int|null, own:bool}|null  $domain
     * @param  array{name:string, search_id:int|null, own:bool}|null  $name
     */
    public static function addService(int $id, ?array $domain = null, ?array $name = null): void
    {
        session([self::KEY . '.services' => array_values(array_unique([...self::serviceIds(), $id]))]);

        if ($domain !== null) {
            session([self::KEY . '.service_domains.' . $id => $domain]);
        }

        if ($name !== null) {
            session([self::KEY . '.service_names.' . $id => $name]);
        }
    }

    public static function removeService(int $id): void
    {
        session([self::KEY . '.services' => array_values(array_diff(self::serviceIds(), [$id]))]);
        session()->forget([
            self::KEY . '.service_domains.' . $id,
            self::KEY . '.service_names.' . $id,
        ]);
    }

    /** The already-checked domain carried by a cart service, if any. */
    public static function serviceDomain(int $id): ?array
    {
        return self::normaliseCheck(session(self::KEY . '.service_domains.' . $id));
    }

    /** The already-checked business name carried by a cart service, if any. */
    public static function serviceName(int $id): ?array
    {
        return self::normaliseCheck(session(self::KEY . '.service_names.' . $id));
    }

    /** serviceDomain() plus the price it would be charged (display only — checkout recomputes it). */
    public static function serviceDomainWithPrice(int $id): ?array
    {
        $domain = self::serviceDomain($id);

        return $domain === null ? null : $domain + ['price' => self::domainPrice($domain)];
    }

    /**
     * Price for a carried domain: the price recorded on its availability
     * check when there is one, otherwise the configured price for its
     * extension. Null when neither is known (quote needed).
     */
    public static function domainPrice(array $domain): ?float
    {
        if (! empty($domain['search_id'])) {
            $price = DomainNameSearch::query()
                ->where('id', $domain['search_id'])
                ->where('succeeded', true)
                ->where('available', true)
                ->value('price');

            if ($price !== null) {
                return (float) $price;
            }
        }

        return DomainTldPrice::priceFor($domain['name']);
    }

    // ------------------------------------------------------------------
    // Verification of what the browser claims
    // ------------------------------------------------------------------

    /**
     * Accepts a domain only when it is backed by a real availability check
     * for that exact domain (so a tampered search id can't attach someone
     * else's check) OR the client states they already own it and $ownAllowed.
     * Anything else returns null — the caller must refuse the item.
     *
     * @return array{name: string, search_id: int|null, own: bool}|null
     */
    public static function verifiedDomain(?string $domain, ?int $searchId, bool $own = false): ?array
    {
        $domain = $domain ? mb_strtolower(trim($domain)) : null;

        if ($domain === null || $domain === '') {
            return null;
        }

        if ($searchId !== null) {
            $valid = DomainNameSearch::query()
                ->where('id', $searchId)
                ->where('domain', $domain)
                ->where('succeeded', true)
                ->where('available', true)
                ->exists();

            if ($valid) {
                return ['name' => $domain, 'search_id' => $searchId, 'own' => false];
            }
        }

        if ($own && mb_strlen($domain) >= 4) {
            return ['name' => $domain, 'search_id' => null, 'own' => true];
        }

        return null;
    }

    /**
     * Every CAC entity type a name search can have been run under. The CAC
     * register lookup itself is entity-agnostic (the provider only sends the
     * company name), so a name proven available under ANY of these counts for
     * a package of another type — e.g. the name searched in the homepage hero
     * (business-name) carried into a Private Limited Company package.
     *
     * @return list<string>
     */
    public static function cacEntityTypes(): array
    {
        return array_values(Package::NAME_SEARCH_ENTITY_TYPES);
    }

    /**
     * Business-name twin of verifiedDomain(): a CAC name check that really
     * exists for that name, or an "I already have this name" statement when
     * $own is allowed. $entityType is the type the item asks for (null when
     * it has no name check of its own); see cacEntityTypes() for why any CAC
     * type is accepted.
     *
     * @return array{name: string, search_id: int|null, own: bool}|null
     */
    public static function verifiedName(?string $name, ?int $searchId, ?string $entityType, bool $own = false): ?array
    {
        $name = $name !== null ? trim(preg_replace('/\s+/', ' ', $name)) : null;

        if ($name === null || $name === '') {
            return null;
        }

        if ($searchId !== null) {
            $search = CacNameSearch::query()
                ->where('id', $searchId)
                ->where('succeeded', true)
                ->where('available', true)
                ->whereIn('entity_type', self::cacEntityTypes())
                ->first();

            if ($search !== null && self::sameName($search->name, $name)) {
                return ['name' => $search->name, 'search_id' => $search->id, 'own' => false];
            }
        }

        if ($own && mb_strlen($name) >= 3) {
            return ['name' => $name, 'search_id' => null, 'own' => true];
        }

        return null;
    }

    public static function sameName(string $a, string $b): bool
    {
        $norm = fn (string $v) => preg_replace('/\s+/', ' ', mb_strtolower(trim($v)));

        return $norm($a) === $norm($b);
    }

    // ------------------------------------------------------------------
    // Package
    // ------------------------------------------------------------------

    /** The already-checked domain riding along with the cart's package, if any. */
    public static function domain(): ?array
    {
        return self::normaliseCheck(session(self::KEY . '.package_domain'));
    }

    /** The already-checked business name riding along with the cart's package, if any. */
    public static function packageName(): ?array
    {
        return self::normaliseCheck(session(self::KEY . '.package_name'));
    }

    /** Setting a package always resets its checks to whatever is passed (null = none). */
    public static function setPackage(int $id, ?array $domain = null, ?array $name = null): void
    {
        session([
            self::KEY . '.package_id' => $id,
            self::KEY . '.package_domain' => $domain,
            self::KEY . '.package_name' => $name,
        ]);
    }

    public static function clearPackage(): void
    {
        session()->forget([
            self::KEY . '.package_id',
            self::KEY . '.package_domain',
            self::KEY . '.package_name',
        ]);
    }

    public static function clear(): void
    {
        session()->forget(self::KEY);
    }

    /**
     * Drop what a paid Engagement bought from the cart, leaving anything
     * else in it (e.g. a quote-only service that was never part of the
     * checkout) where it was.
     */
    public static function forgetPurchased(Engagement $engagement): void
    {
        foreach ($engagement->serviceOrders as $order) {
            self::removeService((int) $order->service_id);
        }

        if ($engagement->package_id && self::packageId() === (int) $engagement->package_id) {
            self::clearPackage();
        }
    }

    /** @return array{name: string, search_id: int|null, own: bool}|null */
    private static function normaliseCheck(mixed $value): ?array
    {
        if (! is_array($value) || empty($value['name'])) {
            return null;
        }

        return [
            'name' => (string) $value['name'],
            'search_id' => isset($value['search_id']) ? (int) $value['search_id'] : null,
            'own' => (bool) ($value['own'] ?? false),
        ];
    }
}