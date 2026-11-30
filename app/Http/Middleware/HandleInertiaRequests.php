<?php

namespace App\Http\Middleware;

use App\Enums\UserRole;
use App\Http\Controllers\PackagesPageController;
use App\Models\Module;
use App\Models\Page;
use App\Models\Vendor;
use App\Models\VendorMessage;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        $user = $request->user();

        return [
            ...parent::share($request),
            'name' => config('app.name'),
            'auth' => [
                'user' => $user
                    ? tap(clone $user)
                        // Internal columns the browser never needs.
                        ->makeHidden(['google_id', 'disabled_at', 'avatar_path'])
                        ->setAttribute('google_linked', filled($user->google_id))
                    : null,
            ],
            // Feeds ProfileCompletionBanner and the progress card on
            // Settings > Profile — see App\Support\ProfileCompletion.
            'profileCompletion' => fn () => $user ? \App\Support\ProfileCompletion::for($user) : null,
            // Session flash, shared globally so any back()->with('error'/
            // 'status', ...) — including bootstrap/app.php's Inertia
            // HttpException renderer — surfaces as a banner wherever
            // AppSidebarLayout is mounted, without every controller/page
            // needing to pass it through manually.
            'flash' => [
                'status' => fn () => $request->session()->get('status'),
                'error' => fn () => $request->session()->get('error'),
            ],
            // Display currency for prices (IP country / switcher choice) —
            // see App\Support\DisplayCurrency. Charges stay in naira.
            'currency' => fn () => app(\App\Support\DisplayCurrency::class)->payload($request),
            // VAT % and whether the card fee is passed on — the cart shows an
            // estimate from this; the real figures come from PaymentCharges.
            'chargePolicy' => fn () => \App\Models\PaymentChargeSetting::current()->publicSummary(),
            'sidebarOpen' => ! $request->hasCookie('sidebar_state') || $request->cookie('sidebar_state') === 'true',
            // Every module key the current user's role is allowed to reach,
            // computed via Module::accessibleTo() — the same cached lookup
            // EnsureModuleAccess and the per-role dashboards use.
            // Module::allowsRole() already treats admin as implicitly
            // allowed regardless of the stored roles array, so no separate
            // admin branch is needed here.
            'accessibleModules' => $this->accessibleModuleKeys($user),
            // Red to-do / unread-notification counts per sidebar href, every
            // portal — see App\Support\SidebarCounts.
            'sidebarCounts' => fn () => $user ? \App\Support\SidebarCounts::for($user) : (object) [],
            // Feeds pricing-section.jsx wherever it's embedded (e.g. the
            // homepage) without that page's own controller needing to
            // fetch the catalog itself. Skipped on admin routes, which
            // never render it, to avoid the extra queries on every
            // authenticated admin request.
            ...($request->routeIs('admin.*') ? [] : [
                'packages' => fn () => \App\Support\SharedCatalog::packages(),
                'services' => fn () => \App\Support\SharedCatalog::services(),
                // Types with no services yet — listed in the header Services
                // dropdown under their primary category (buildPhases).
                'navTypes' => fn () => \App\Support\SharedCatalog::navTypes(),
                // Session cart — see App\Support\SessionCart / resources/js/lib/cart.js.
                'cart' => fn () => \App\Support\SessionCart::get(),
                // Feeds header-3.jsx (the utility stripe + nav mega-menu),
                // mounted at the top of every marketing page. Shared
                // globally for the same reason as `footer` above — one
                // editable place instead of nine. Content lives in the
                // pages module under the reserved slug "site-header" (see
                // PageContentSeeder::seedSiteHeader and Admin > Website
                // Pages), not a real routed page.
                'header' => fn () => \App\Support\SharedCatalog::pageSections('site-header'),
                // Feeds cta-footer.jsx (the CTA strip + <footer>), mounted
                // at the bottom of every marketing page. Shared globally
                // — rather than passed per-page like the `sections` prop
                // other pages/components use — because CTAFooter is the
                // same component on every page and editing it should mean
                // editing it once, not once per page. Content lives in
                // the pages module under the reserved slug "site-footer"
                // (see PageContentSeeder::seedSiteFooter and
                // Admin > Website Pages), not a real routed page.
                'footer' => fn () => \App\Support\SharedCatalog::pageSections('site-footer'),
                // Labels and messages for the cart page, the domain /
                // business-name search fields and the "before you add this
                // to your cart" prompt. Shared globally because those
                // components appear on public pages, the cart and the client
                // order wizard alike (see resources/js/lib/use-checkout-copy.ts).
                // Reserved slug "site-checkout" in Admin > Website Pages, not
                // a routed page.
                'checkoutCopy' => fn () => \App\Support\SharedCatalog::pageSections('site-checkout'),
            ]),
            // Feeds ChatWidget, mounted in ClientLayout for every client-role
            // page. Guarded to the client role (rather than a route prefix,
            // since — per ClientLayout's own note — the client role sits
            // outside the module-permission system routes/client.php is
            // grouped under) so admin/staff requests skip the extra queries.
            ...($this->isClient($user) ? [
                'client' => fn () => $user->client,
                'advisor' => fn () => $user->client ? \App\Support\AdvisorClients::chatAdvisorFor($user->client) : null,
                'chatMessages' => fn () => $user->client
                    ? $user->client->messages()->with('sender')->latest()->take(50)->get()->reverse()->values()
                    : [],
            ] : []),
            // Feeds AdminChatWidget (AdminLayout) — the advisor's floating
            // inbox of clients they can chat with, with unread badges.
            // Agent role only; admin uses the full Client Messages page.
            ...($this->isAgent($user) ? [
                'advisorClients' => fn () => \App\Support\AdvisorClients::inbox($user),
            ] : []),
            // Feeds VendorInboxWidget, mounted in AdminLayout for every
            // admin/* page — admin/staff's floating balloon listing every
            // vendor thread with an unread badge, so a negotiation reply
            // is visible no matter which module they're currently in.
            ...($this->isAdminOrStaff($user) ? [
                'vendorChatThreads' => fn () => $this->vendorChatThreads($user),
            ] : []),
        ];
    }

    private function isClient(?object $user): bool
    {
        if (! $user) {
            return false;
        }

        $role = $user->role instanceof UserRole ? $user->role->value : $user->role;

        return $role === UserRole::Client->value;
    }

    private function isAgent(?object $user): bool
    {
        if (! $user) {
            return false;
        }

        $role = $user->role instanceof UserRole ? $user->role->value : $user->role;

        return $role === UserRole::Agent->value;
    }

    private function isVendor(?object $user): bool
    {
        if (! $user) {
            return false;
        }

        $role = $user->role instanceof UserRole ? $user->role->value : $user->role;

        return $role === UserRole::Vendor->value;
    }

    private function isAdminOrStaff(?object $user): bool
    {
        if (! $user) {
            return false;
        }

        $role = $user->role instanceof UserRole ? $user->role->value : $user->role;

        return in_array($role, [UserRole::Admin->value, UserRole::Staff->value], true);
    }

    /**
     * Every vendor with their latest message + how many of the OTHER
     * side's messages are still unread — the data the floating inbox
     * balloon needs. One grouped query for unread counts rather than
     * one query per vendor, since (unlike the dedicated
     * VendorChatController::index page) this now runs on every
     * admin/staff request.
     *
     * @return array<int, array<string, mixed>>
     */
    private function vendorChatThreads(object $user): array
    {
        $unreadCounts = VendorMessage::query()
            ->whereNull('read_at')
            ->where('sender_id', '!=', $user->id)
            ->selectRaw('vendor_id, count(*) as unread_count')
            ->groupBy('vendor_id')
            ->pluck('unread_count', 'vendor_id');

        return Vendor::query()
            ->with(['messages' => fn ($q) => $q->latest()->limit(1)])
            ->orderBy('name')
            ->get(['id', 'name'])
            ->map(fn (Vendor $vendor) => [
                'id' => $vendor->id,
                'name' => $vendor->name,
                'latest_message' => $vendor->messages->first(),
                'unread_count' => $unreadCounts->get($vendor->id, 0),
            ])
            ->values()
            ->all();
    }

    /**
     * @return array<int, string>
     */
    private function accessibleModuleKeys(?object $user): array
    {
        if (! $user) {
            return [];
        }

        $role = $user->role instanceof UserRole ? $user->role->value : $user->role;

        // A user whose role hasn't been set (e.g. a freshly created model
        // that never re-read the column's DB default) has no module access.
        if (! is_string($role) || $role === '') {
            return [];
        }

        return Module::accessibleTo($role)->pluck('key')->values()->all();
    }
}