<?php

namespace App\Http\Controllers;

use App\Models\Advisor;
use App\Models\Client;
use App\Models\Engagement;
use App\Models\JobAssignment;
use App\Models\Module;
use App\Models\ServiceOrder;
use App\Models\User;
use App\Models\Vendor;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;

/**
 * Backs the "Search clients, engagements, IDs…" box in
 * AppSidebarHeader — mounted for every role via AppSidebarLayout, so
 * this one endpoint has to branch per role rather than living behind
 * a single module: gate the way admin.php's resources do.
 *
 * Mirrors the three-way split every other cross-role concern in this
 * app already follows (AdvisorCaseController / VendorJobController /
 * routes/client.php's portal.* routes): client/agent/vendor each get a
 * hard-scoped "your own records only" query with no admin module
 * system involved at all, while admin/staff run the normal
 * company-wide queries — but gated per-entity through
 * Module::allCached(), the same source of truth EnsureModuleAccess
 * uses, so a search result never surfaces something the requesting
 * admin/staff account couldn't already reach by clicking through the
 * sidebar themselves.
 */
class SearchController extends Controller
{
    /** Results per category in the dropdown — this is a quick-jump box, not a full search page. */
    private const LIMIT = 5;

    public function index(Request $request): JsonResponse
    {
        $term = trim((string) $request->string('q'));

        if (mb_strlen($term) < 2) {
            return response()->json(['groups' => []]);
        }

        $user = $request->user();

        $groups = match ($user->role) {
            'client' => $this->searchClient($user, $term),
            'agent' => $this->searchAdvisor($user, $term),
            'vendor' => $this->searchVendor($user, $term),
            default => $this->searchStaff($user, $term), // admin, staff
        };

        return response()->json([
            'groups' => $groups->filter(fn ($group) => $group['items']->isNotEmpty())
                ->map(fn ($group) => [
                    'label' => $group['label'],
                    'items' => $group['items']->values(),
                ])
                ->values(),
        ]);
    }

    /**
     * Client role sits outside the module-permission system entirely
     * (see Module.php / admin.php) — scoped directly to this client's
     * own business-registration engagements and service orders, same
     * ownership boundary routes/client.php's portal.* routes enforce.
     */
    private function searchClient(User $user, string $term): Collection
    {
        $client = $user->client;

        if (! $client) {
            return collect();
        }

        $engagements = $client->engagements()
            ->with('package:id,name')
            ->where(fn (Builder $q) => $this->matchAny($q, $term, ['reference', 'proposed_name']))
            ->latest()
            ->limit(self::LIMIT)
            ->get();

        $orders = ServiceOrder::query()
            ->where('client_id', $client->id)
            ->with('service:id,name')
            ->where(fn (Builder $q) => $this->matchAny($q, $term, ['reference']))
            ->latest()
            ->limit(self::LIMIT)
            ->get();

        return collect([
            [
                'label' => 'Business registrations',
                'items' => $engagements->map(fn (Engagement $e) => $this->item(
                    $e->package?->name ?? $e->reference,
                    $e->reference,
                    route('portal.business-registration.show', $e),
                )),
            ],
            [
                'label' => 'Service orders',
                'items' => $orders->map(fn (ServiceOrder $o) => $this->item(
                    $o->service?->name ?? $o->reference,
                    $o->reference,
                    route('portal.services.show', $o),
                )),
            ],
        ]);
    }

    /**
     * Advisor (role: agent) — also outside the module system (see
     * ModuleSeeder's comment on why $agent was trimmed off every
     * company-wide module). Scoped to $user->advisor->engagements(),
     * the exact same ownership check AdvisorCaseController::index()
     * uses for the "My Cases" list.
     */
    private function searchAdvisor(User $user, string $term): Collection
    {
        $advisor = $user->advisor;

        if (! $advisor) {
            return collect();
        }

        $engagements = $advisor->engagements()
            ->with('client:id,name')
            ->where(function (Builder $q) use ($term) {
                $this->matchAny($q, $term, ['reference', 'proposed_name']);
                $q->orWhereHas('client', fn (Builder $cq) => $this->matchAny($cq, $term, ['name']));
            })
            ->latest()
            ->limit(self::LIMIT)
            ->get();

        return collect([
            [
                'label' => 'My cases',
                'items' => $engagements->map(fn (Engagement $e) => $this->item(
                    $e->client?->name ?? $e->reference,
                    $e->reference,
                    route('admin.advisor.cases.show', $e),
                )),
            ],
        ]);
    }

    /**
     * Vendor — same idea as advisor, scoped to $user->vendor->jobAssignments(),
     * the ownership boundary VendorJobController already enforces.
     * assignable (Engagement or ServiceOrder) is filtered in PHP after a
     * bounded fetch rather than a cross-type whereHasMorph, since a
     * single vendor's job queue is small and this keeps the query simple.
     */
    private function searchVendor(User $user, string $term): Collection
    {
        $vendor = $user->vendor;

        if (! $vendor) {
            return collect();
        }

        $needle = mb_strtolower($term);

        $jobs = $vendor->jobAssignments()
            ->with(['assignable' => fn ($morphTo) => $morphTo->morphWith([
                Engagement::class => ['client:id,name'],
                ServiceOrder::class => ['client:id,name', 'service:id,name'],
            ])])
            ->latest()
            ->limit(50)
            ->get()
            ->filter(function (JobAssignment $job) use ($needle) {
                $assignable = $job->assignable;
                $haystack = mb_strtolower(implode(' ', array_filter([
                    $assignable?->reference,
                    $assignable?->client?->name,
                ])));

                return $assignable && str_contains($haystack, $needle);
            })
            ->take(self::LIMIT);

        return collect([
            [
                'label' => 'My jobs',
                'items' => $jobs->map(fn (JobAssignment $job) => $this->item(
                    $job->assignable?->client?->name ?? $job->assignable?->reference ?? 'Job',
                    $job->assignable?->reference ?? '',
                    route('admin.vendor.jobs.show', $job),
                )),
            ],
        ]);
    }

    /**
     * Admin/staff — the normal company-wide queries, one per entity,
     * each individually gated by whether this user's role can reach
     * that Module (mirrors EnsureModuleAccess's own check exactly, so
     * results here can never exceed what module:key would let the
     * same user click through to). Admin always passes, same as the
     * middleware.
     */
    private function searchStaff(User $user, string $term): Collection
    {
        $groups = collect();

        if ($this->moduleAllows('clients', $user)) {
            $clients = Client::query()
                ->where(fn (Builder $q) => $this->matchAny($q, $term, ['reference', 'name', 'email', 'phone']))
                ->latest()
                ->limit(self::LIMIT)
                ->get();

            $groups->push([
                'label' => 'Clients',
                'items' => $clients->map(fn (Client $c) => $this->item(
                    $c->name,
                    $c->email ?? $c->reference,
                    route('admin.clients.show', $c),
                )),
            ]);
        }

        if ($this->moduleAllows('engagements', $user)) {
            $engagements = Engagement::query()
                ->with('client:id,name')
                ->where(function (Builder $q) use ($term) {
                    $this->matchAny($q, $term, ['reference', 'proposed_name']);
                    $q->orWhereHas('client', fn (Builder $cq) => $this->matchAny($cq, $term, ['name']));
                })
                ->latest()
                ->limit(self::LIMIT)
                ->get();

            $groups->push([
                'label' => 'Engagements',
                // No dedicated show page for engagements — the index's
                // list/board view is the detail surface. `q` re-runs this
                // same reference/proposed_name/client-name match there
                // (see EngagementController::index) so the link actually
                // lands on the record, not just the unfiltered list.
                'items' => $engagements->map(fn (Engagement $e) => $this->item(
                    $e->client?->name ?? $e->reference,
                    $e->reference,
                    route('admin.engagements.index', ['q' => $e->reference]),
                )),
            ]);
        }

        if ($this->moduleAllows('service-orders', $user)) {
            $orders = ServiceOrder::query()
                ->with('client:id,name')
                ->where(fn (Builder $q) => $this->matchAny($q, $term, ['reference']))
                ->latest()
                ->limit(self::LIMIT)
                ->get();

            $groups->push([
                'label' => 'Service orders',
                'items' => $orders->map(fn (ServiceOrder $o) => $this->item(
                    $o->client?->name ?? $o->reference,
                    $o->reference,
                    route('admin.service-orders.show', $o),
                )),
            ]);
        }

        if ($this->moduleAllows('vendors', $user)) {
            $vendors = Vendor::query()
                ->where(fn (Builder $q) => $this->matchAny($q, $term, ['name', 'contact_name', 'email']))
                ->latest()
                ->limit(self::LIMIT)
                ->get();

            $groups->push([
                'label' => 'Vendors',
                'items' => $vendors->map(fn (Vendor $v) => $this->item(
                    $v->name,
                    $v->email ?? $v->contact_name ?? '',
                    route('admin.vendors.show', $v),
                )),
            ]);
        }

        if ($this->moduleAllows('advisors', $user)) {
            $advisors = Advisor::query()
                ->with('user:id,name,email')
                ->whereHas('user', fn (Builder $q) => $this->matchAny($q, $term, ['name', 'email']))
                ->latest()
                ->limit(self::LIMIT)
                ->get();

            $groups->push([
                'label' => 'Advisors',
                // No dedicated show page for advisors either — index
                // fetches its full list client-side, so there's no `q`
                // to deep-link; this just lands on the list.
                'items' => $advisors->map(fn (Advisor $a) => $this->item(
                    $a->user?->name ?? $a->reference,
                    $a->user?->email ?? $a->reference,
                    route('admin.advisors.index'),
                )),
            ]);
        }

        if ($this->moduleAllows('users', $user)) {
            $users = User::query()
                ->where(fn (Builder $q) => $this->matchAny($q, $term, ['name', 'email']))
                ->latest()
                ->limit(self::LIMIT)
                ->get();

            $groups->push([
                'label' => 'Users',
                'items' => $users->map(fn (User $u) => $this->item(
                    $u->name,
                    $u->email,
                    route('admin.users.show', $u),
                )),
            ]);
        }

        return $groups;
    }

    /**
     * Same check EnsureModuleAccess::handle() runs — admin always
     * passes, everyone else needs the Module row to list their role.
     * A module with no seeded row denies everyone but admin, matching
     * the middleware's own fallback.
     */
    private function moduleAllows(string $key, User $user): bool
    {
        if ($user->hasRole(\App\Enums\UserRole::Admin->value)) {
            return true;
        }

        $module = Module::allCached()->firstWhere('key', $key);

        return $module && $module->allowsRole($user->role);
    }

    /**
     * @param array<int, string> $columns
     */
    private function matchAny(Builder $query, string $term, array $columns): Builder
    {
        $escaped = str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $term);

        foreach ($columns as $i => $column) {
            $method = $i === 0 ? 'where' : 'orWhere';
            $query->{$method}($column, 'like', "%{$escaped}%");
        }

        return $query;
    }

    private function item(string $title, string $subtitle, string $url): array
    {
        return ['title' => $title, 'subtitle' => $subtitle, 'url' => $url];
    }
}
