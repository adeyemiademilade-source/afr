<?php

namespace Database\Seeders;

use App\Models\Service;
use App\Models\ServiceType;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/**
 * Makes the services table match the seeders exactly.
 *
 *   php artisan db:seed --class=ServiceCatalogueReplaceSeeder
 *
 * (DatabaseSeeder calls this in place of the individual service seeders.)
 *
 * What it does, in one transaction:
 *   1. Runs the catalogue seeders (ServiceTypeSeeder, ServiceSeeder,
 *      ServicePhaseSeeder, ServiceTypePhaseSeeder, ServiceCatalogueSyncSeeder).
 *      Each service they define is created or updated to the seeder's values,
 *      restored if it had been deleted in admin, set active, and registered
 *      with keep().
 *   2. Runs the intake seeders (type defaults, overrides, per-service forms).
 *   3. Soft-deletes (and deactivates) every service and every service type that
 *      no seeder defines.
 *      They are soft-deleted rather than removed because service_orders
 *      references services with ON DELETE RESTRICT -- existing orders keep
 *      working, and the services disappear from the site and admin lists.
 *
 * Safety: if no seeder registered a single service, nothing is removed.
 *
 * `reference` and `slug` are unique. References are parked on temporary values
 * first so a changed seed order cannot collide with an old row, then each
 * service gets its previous reference back where it is still free.
 */
class ServiceCatalogueReplaceSeeder extends Seeder
{
    /** @var array<int, int> ids of every service the seeders defined this run */
    private static array $kept = [];

    /** @var array<int, int> ids of every service type the seeders defined this run */
    private static array $keptTypes = [];

    /** Called by ServiceTypeSeeder for each service type it defines. */
    public static function keepType(ServiceType $type): void
    {
        self::$keptTypes[(int) $type->id] = (int) $type->id;
    }

    /** Called by the catalogue seeders for each service they define. */
    public static function keep(Service $service): void
    {
        self::$kept[(int) $service->id] = (int) $service->id;
    }

    public function run(): void
    {
        self::$kept = [];
        self::$keptTypes = [];

        DB::transaction(function (): void {
            $original = Service::withTrashed()->pluck('reference', 'id')->all();

            foreach (array_keys($original) as $id) {
                DB::table('services')->where('id', $id)->update(['reference' => 'TMP-' . $id]);
            }

            $this->call([
                ServiceTypeSeeder::class,
                ServiceSeeder::class,
                ServicePhaseSeeder::class,
                ServiceTypePhaseSeeder::class,
                ServiceCatalogueSyncSeeder::class,
            ]);

            $this->restoreReferences($original);

            $this->call([
                // type-level defaults, per-service exceptions, then the per-service
                // Word-form schemas (each needs the services above to exist)
                ServiceTypeIntakeSchemaSeeder::class,
                ServiceIntakeSchemaOverridesSeeder::class,
                ServiceIntakeFormSeeder::class,
            ]);

            $this->removeOthers();
            $this->removeOtherTypes();
        });
    }

    /** @param array<int, string> $original id => reference before this run */
    private function restoreReferences(array $original): void
    {
        $parked = Service::withTrashed()->where('reference', 'like', 'TMP-%')->get();

        foreach ($parked as $service) {
            $previous = $original[$service->id] ?? null;
            $free = $previous !== null
                && ! Service::withTrashed()->where('reference', $previous)->where('id', '!=', $service->id)->exists();

            if ($free) {
                DB::table('services')->where('id', $service->id)->update(['reference' => $previous]);
            } elseif (isset(self::$kept[$service->id])) {
                DB::table('services')->where('id', $service->id)->update(['reference' => $this->nextReference()]);
            }
            // services about to be removed keep their TMP- reference (unique)
        }
    }

    private function removeOthers(): void
    {
        if (self::$kept === []) {
            $this->command?->warn('ServiceCatalogueReplaceSeeder: no services were registered by the seeders -- nothing removed.');

            return;
        }

        $extra = Service::whereNotIn('id', array_values(self::$kept))->get();

        foreach ($extra as $service) {
            $service->forceFill(['is_active' => false])->save();
            $service->delete(); // soft delete: orders keep their service_id
        }

        $this->command?->info(sprintf(
            'ServiceCatalogueReplaceSeeder: %d services from the seeders, %d other services removed.',
            count(self::$kept),
            $extra->count(),
        ));
    }

    /**
     * Same replacement for service types: any type the seeders do not define
     * is deactivated and soft-deleted (services keep their history; types are
     * only ever referenced through services, which are handled above).
     */
    private function removeOtherTypes(): void
    {
        if (self::$keptTypes === []) {
            $this->command?->warn('ServiceCatalogueReplaceSeeder: no service types were registered by the seeders -- none removed.');

            return;
        }

        $extra = ServiceType::whereNotIn('id', array_values(self::$keptTypes))->get();

        foreach ($extra as $type) {
            $type->forceFill(['is_active' => false])->save();
            $type->delete();
        }

        $this->command?->info(sprintf(
            'ServiceCatalogueReplaceSeeder: %d service types from the seeders, %d other types removed.',
            count(self::$keptTypes),
            $extra->count(),
        ));

        $uncategorised = ServiceType::whereNull('service_phase_id')->pluck('slug')->all();

        if ($uncategorised !== []) {
            $this->command?->warn('Service types with no START / OPERATE / GROW category (add them to ServiceTypePhaseSeeder::DEFAULTS): ' . implode(', ', $uncategorised));
        }
    }

    private function nextReference(): string
    {
        $n = (int) (Service::withTrashed()->max('id') ?? 0) + 1;

        while (Service::withTrashed()->where('reference', sprintf('SVC-%03d', $n))->exists()) {
            $n++;
        }

        return sprintf('SVC-%03d', $n);
    }
}
