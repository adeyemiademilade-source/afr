<?php

namespace App\Http\Controllers\Client;

use App\Http\Controllers\Controller;
use App\Models\Package;
use App\Models\Service;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Single guided entry point for both business-registration packages
 * and a-la-carte services. This controller only assembles the catalog
 * data the wizard renders — actual order creation still goes through
 * the existing portal.business-registration.store / portal.services.store
 * endpoints, so validation and persistence stay where they already live.
 *
 * CONFIRMED against Package.php / Service.php — the two models are NOT
 * symmetric, despite looking like they should be:
 *   - Package::service_type is a plain string column (real scopeActive()
 *     scope used here), matching how Client\EngagementController and
 *     Admin\EngagementController already treat it.
 *   - Service::service_type was DROPPED in migration
 *     2026_07_16_023428_add_service_type_id_to_services_table, replaced
 *     by service_type_id + a real serviceType() belongsTo relation.
 *     The original version of this file had this half right (assumed
 *     the relation for both); selecting a `service_type` column on
 *     Service would now throw, since it no longer exists.
 */
class OrderWizardController extends Controller
{
    public function create(Request $request): Response
    {
        $client = $request->user()->client;
        abort_unless($client, 403, 'No client profile found for this account.');

        return Inertia::render('client/orders/New', [
            'packages' => Package::active()
                ->orderBy('sort_order')
                ->orderBy('name')
                ->get(['id', 'service_type', 'name', 'description', 'price']),
            'services' => Service::where('is_active', true)
                ->with('serviceType:id,name')
                ->orderBy('sort_order')
                ->orderBy('name')
                ->get(['id', 'service_type_id', 'name', 'description', 'price']),
            // For the services track only — lets a client attach the
            // order to an in-progress business registration instead of
            // ordering it standalone. Same query Browse() already uses.
            'engagements' => $client->engagements()
                ->whereNotIn('status', ['completed', 'cancelled'])
                ->get(['id', 'reference']),
            // Lets Browse.tsx / the business-registration index deep-link
            // straight into step 2 with a track + item already chosen.
            'preselect' => [
                'track' => $request->string('track')->toString() ?: null,
                'package_id' => $request->integer('package_id') ?: null,
                'service_id' => $request->integer('service_id') ?: null,
            ],
        ]);
    }
}