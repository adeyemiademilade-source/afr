<?php

namespace App\Http\Middleware;

use App\Enums\UserRole;
use App\Http\Controllers\PackagesPageController;
use App\Models\Module;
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
                'user' => $user,
            ],
            'sidebarOpen' => ! $request->hasCookie('sidebar_state') || $request->cookie('sidebar_state') === 'true',
            // Every module key the current user's role is allowed to reach,
            // computed via Module::accessibleTo() — the same cached lookup
            // EnsureModuleAccess and the per-role dashboards use.
            // Module::allowsRole() already treats admin as implicitly
            // allowed regardless of the stored roles array, so no separate
            // admin branch is needed here.
            'accessibleModules' => $this->accessibleModuleKeys($user),
            // Feeds pricing-section.jsx wherever it's embedded (e.g. the
            // homepage) without that page's own controller needing to
            // fetch the catalog itself. Skipped on admin routes, which
            // never render it, to avoid the extra queries on every
            // authenticated admin request.
            ...($request->routeIs('admin.*') ? [] : [
                'packages' => fn () => PackagesPageController::activePackages(),
                'services' => fn () => PackagesPageController::activeServices(),
            ]),
            // Feeds ChatWidget, mounted in ClientLayout for every client-role
            // page. Guarded to the client role (rather than a route prefix,
            // since — per ClientLayout's own note — the client role sits
            // outside the module-permission system routes/client.php is
            // grouped under) so admin/staff requests skip the extra queries.
            ...($this->isClient($user) ? [
                'client' => fn () => $user->client,
                'advisor' => fn () => $user->client?->advisor,
                'chatMessages' => fn () => $user->client
                    ? $user->client->messages()->with('sender')->latest()->take(50)->get()->reverse()->values()
                    : [],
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

    /**
     * @return array<int, string>
     */
    private function accessibleModuleKeys(?object $user): array
    {
        if (! $user) {
            return [];
        }

        $role = $user->role instanceof UserRole ? $user->role->value : $user->role;

        return Module::accessibleTo($role)->pluck('key')->values()->all();
    }
}