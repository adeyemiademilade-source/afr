<?php

namespace Database\Seeders;

use App\Models\ServicePhase;
use App\Models\ServiceType;
use Illuminate\Database\Seeder;

/**
 * Gives every service type a default primary category (START / OPERATE /
 * GROW) for the header "Services" dropdown.
 *
 * The dropdown (service-drop-down.jsx -> buildPhases()) lists a service
 * under its explicit service group when it has one; otherwise it falls back
 * to the service's TYPE and that type's service_phase_id. Nothing set that
 * column, so any service without a group was missing from the dropdown.
 *
 * The seeder is the source of truth: every type below is set to its category
 * on every run, replacing whatever is in the database (including a category
 * chosen under Admin > Service Types, and types that had none). A type that
 * ServiceTypeSeeder defines but this map lacks is reported by
 * ServiceCatalogueReplaceSeeder, so none is left without a category.
 * Run after ServiceTypeSeeder and ServicePhaseSeeder (needs both).
 */
class ServiceTypePhaseSeeder extends Seeder
{
    /** service_types.slug => service_phases.slug */
    private const DEFAULTS = [
        // START — forming & setting up the business
        'business-name' => 'start',
        'private-limited-company' => 'start',
        'public-limited-company' => 'start',
        'limited-liability-partnership' => 'start',
        'incorporated-trustees-ngo' => 'start',
        'name-reservation' => 'start',
        'tin-vat' => 'start',
        'tax-advisory-regularization' => 'start',
        'corporate-banking' => 'start',
        'trademark' => 'start',
        'intellectual-property-protection' => 'start',
        'branding' => 'start',
        'domain-hosting' => 'start',

        // OPERATE — running the business day-to-day
        'virtual-address' => 'operate',
        'address' => 'operate',
        'hr-operations' => 'operate',
        'accounting' => 'operate',
        'corporate-secretarial' => 'operate',
        'data-protection-governance' => 'operate',
        'compliance-license-regulatory' => 'operate',
        'business-technology' => 'operate',

        // GROW — marketing, advisory and trade
        'digital-marketing' => 'grow',
        'export-licence' => 'grow',
        'free-trade-enterprise' => 'grow',
        'business-growth-advisory' => 'grow',
    ];

    public function run(): void
    {
        $phaseIds = ServicePhase::pluck('id', 'slug');

        foreach (self::DEFAULTS as $typeSlug => $phaseSlug) {
            $phaseId = $phaseIds[$phaseSlug] ?? null;

            if ($phaseId === null) {
                $this->command?->warn("ServiceTypePhaseSeeder: phase \"{$phaseSlug}\" not found — run ServicePhaseSeeder first.");

                continue;
            }

            ServiceType::withTrashed()
                ->where('slug', $typeSlug)
                ->update(['service_phase_id' => $phaseId]);
        }
    }
}
