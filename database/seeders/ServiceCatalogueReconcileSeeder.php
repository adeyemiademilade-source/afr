<?php

namespace Database\Seeders;

use App\Models\Service;
use App\Models\ServiceType;
use App\Support\SharedCatalog;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/**
 * Reconciles services and service types so that whatever the header
 * "Services" dropdown shows can also be found in the admin screens
 * (Admin > Services, Admin > Service Types).
 *
 * Why they drift apart: the dropdown is built from ACTIVE services
 * (PackagesPageController::activeServices -> buildPhases()), while the admin
 * lists hide soft-deleted types and the Services form only offers ACTIVE
 * types. The catalogue seeders soft-delete / deactivate types they drop, but
 * the services under them can stay live, and some services have no type at
 * all. The result: a service (or its type) is on the website menu but the
 * admin cannot see or pick its type.
 *
 * What this does (idempotent -- safe to run any number of times):
 *   1. Restores a soft-deleted type that a non-deleted service still uses.
 *   2. Re-activates an inactive type that has active services (the menu
 *      already shows them, and the admin form only lists active types).
 *   3. Gives a type-less service its group's type -- only when every typed
 *      service in that group shares ONE type (intake forms follow the type,
 *      so an ambiguous group is reported, never guessed).
 *   4. Fills a missing primary category (START/OPERATE/GROW) on a type from
 *      ServiceTypePhaseSeeder's map. A category already set is never changed.
 *   5. Fills a still-missing category from the dropdown GROUPS its services
 *      sit in (when they all sit under one category), so the category the
 *      admin shows for a type is the one the website menu shows it under.
 *   6. Reports dropdown groups that hold active services but are hidden from
 *      the site (group or category switched off) — switch them on, or move
 *      the services, in Admin > Service Types > Dropdown groups.
 *   7. Clears the cached dropdown data so the site matches immediately.
 *
 * It never deletes anything and never renames services or types.
 *
 *   php artisan db:seed --class=ServiceCatalogueReconcileSeeder
 * (migration 2026_11_27_090000 also runs it once on deploy).
 */
class ServiceCatalogueReconcileSeeder extends Seeder
{
    /** What the last run changed / could not decide, for the migration's log. */
    public array $summary = [];

    public function run(): void
    {
        $this->summary = [
            'types_restored' => [],
            'types_activated' => [],
            'services_typed' => [],
            'types_categorised' => [],
            'needs_a_decision' => [],
        ];

        DB::transaction(function () {
            $this->restoreTypesStillInUse();
            $this->activateTypesWithActiveServices();
            $this->typeTheTypelessServices();
            $this->fillMissingCategories();
            $this->reportHiddenGroups();
        });

        // Bulk updates above skip model events, so clear the cache by hand.
        SharedCatalog::flush();

        foreach ($this->summary as $what => $items) {
            if ($items !== []) {
                $this->command?->info("ServiceCatalogueReconcileSeeder {$what}: " . implode(', ', $items));
            }
        }
    }

    /** 1. A deleted type that live services still point at is invisible in admin. */
    private function restoreTypesStillInUse(): void
    {
        $inUse = Service::query()->whereNotNull('service_type_id')->select('service_type_id');

        ServiceType::onlyTrashed()->whereIn('id', $inUse)->get()->each(function (ServiceType $type) {
            $type->restore();
            $this->summary['types_restored'][] = $type->slug;
        });
    }

    /** 2. Services on the menu need their type selectable in the admin form. */
    private function activateTypesWithActiveServices(): void
    {
        $active = Service::query()->where('is_active', true)->whereNotNull('service_type_id')->select('service_type_id');

        ServiceType::query()->where('is_active', false)->whereIn('id', $active)->get()->each(function (ServiceType $type) {
            $type->forceFill(['is_active' => true])->save();
            $this->summary['types_activated'][] = $type->slug;
        });
    }

    /** 3. A service with no type has no intake questions and a blank type in admin. */
    private function typeTheTypelessServices(): void
    {
        $groupIds = Service::query()
            ->whereNull('service_type_id')
            ->whereNotNull('service_group_id')
            ->distinct()
            ->pluck('service_group_id');

        foreach ($groupIds as $groupId) {
            $typeIds = Service::query()
                ->where('service_group_id', $groupId)
                ->whereNotNull('service_type_id')
                ->distinct()
                ->pluck('service_type_id');

            $typeless = Service::query()->where('service_group_id', $groupId)->whereNull('service_type_id')->get();

            if ($typeIds->count() !== 1) {
                foreach ($typeless as $service) {
                    $this->summary['needs_a_decision'][] = "service \"{$service->slug}\" has no type (set one in Admin > Services)";
                }

                continue;
            }

            foreach ($typeless as $service) {
                $service->forceFill(['service_type_id' => $typeIds->first()])->save();
                $this->summary['services_typed'][] = $service->slug;
            }
        }

        // Services outside any group with no type can't be inferred at all.
        Service::query()->whereNull('service_type_id')->whereNull('service_group_id')->pluck('slug')->each(
            fn ($slug) => $this->summary['needs_a_decision'][] = "service \"{$slug}\" has no type and no group"
        );
    }

    /** The one category all of a type's grouped services sit under, or null. */
    private function phaseFromGroups(ServiceType $type): ?int
    {
        $phaseIds = DB::table('services')
            ->join('service_groups', 'service_groups.id', '=', 'services.service_group_id')
            ->where('services.service_type_id', $type->id)
            ->whereNull('services.deleted_at')
            ->distinct()
            ->pluck('service_groups.service_phase_id');

        return $phaseIds->count() === 1 ? (int) $phaseIds->first() : null;
    }

    /** 6. A group with active services that the site hides, because the group or its category is off. */
    private function reportHiddenGroups(): void
    {
        $hidden = DB::table('service_groups as g')
            ->join('service_phases as p', 'p.id', '=', 'g.service_phase_id')
            ->join('services as s', function ($join) {
                $join->on('s.service_group_id', '=', 'g.id')->where('s.is_active', true)->whereNull('s.deleted_at');
            })
            ->where(fn ($q) => $q->where('g.is_active', false)->orWhere('p.is_active', false))
            ->groupBy('g.id', 'g.name', 'g.is_active', 'p.name')
            ->get(['g.name', 'g.is_active', 'p.name as phase', DB::raw('count(s.id) as services')]);

        foreach ($hidden as $row) {
            $why = $row->is_active ? "its category \"{$row->phase}\" is inactive" : 'the group is inactive';
            $this->summary['needs_a_decision'][] = "dropdown group \"{$row->name}\" has {$row->services} active service(s) but is hidden from the site ({$why})";
        }
    }

    /** 4. Types with no primary category fall back to "Additional services". */
    private function fillMissingCategories(): void
    {
        $defaults = (new \ReflectionClass(ServiceTypePhaseSeeder::class))->getConstant('DEFAULTS') ?: [];
        $phaseIds = \App\Models\ServicePhase::pluck('id', 'slug');

        ServiceType::query()->whereNull('service_phase_id')->get()->each(function (ServiceType $type) use ($defaults, $phaseIds) {
            $phaseId = $phaseIds[$defaults[$type->slug] ?? ''] ?? null;

            // Not in the seeder's map: use the category of the dropdown groups
            // its services already sit in, when they all agree on one.
            $phaseId ??= $this->phaseFromGroups($type);

            if ($phaseId === null) {
                $this->summary['needs_a_decision'][] = "type \"{$type->slug}\" has no category (pick one in Admin > Service Types)";

                return;
            }

            $type->forceFill(['service_phase_id' => $phaseId])->save();
            $this->summary['types_categorised'][] = $type->slug;
        });
    }
}
