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
                // 'services:id,name,price' — the wizard's catalog step
                // lists every bundled service under each package (not the
                // 'features' marketing-copy column, which can drift from
                // what's actually attached). Package::services() already
                // orders by pivot sort_order, so no extra ordering needed
                // here. `price` MUST be selected: Package::$appends
                // includes computed_services_total, which is computed
                // for every Package on serialization regardless of
                // whether this page displays it, and it needs each
                // service's price (or pivot price_override) to resolve —
                // omitting it here made every service's price read as
                // null, which the strict guard in
                // getComputedServicesTotalAttribute() now throws on
                // instead of silently miscalculating.
                ->with('services:id,name,slug,price')
                ->orderBy('sort_order')
                ->orderBy('name')
                // 'service_type' MUST stay selected here too, same
                // reasoning as computed_services_total below it: Package's
                // $appends now also includes intake_questions/
                // intake_required_documents (see Package::
                // getIntakeQuestionsAttribute()), which resolve via
                // SERVICE_TYPE_SLUGS[$this->service_type] — omitting the
                // column would make every package serialize with empty
                // question/document arrays, same silent-wrong-answer
                // failure mode as the price omission this comment used to
                // warn about alone.
                ->get(['id', 'reference', 'service_type', 'name', 'description', 'price']),
            'services' => Service::where('is_active', true)
                // intake_schema/search_override must be selected on BOTH
                // sides here now — Service's own (its per-service
                // override, added in 2026_08_28_090000_add_intake_schema_
                // to_services_table and 2026_08_28_120000_add_search_
                // override_to_services_table) AND serviceType's slug
                // (its fallback when a service has no override — see
                // Service::getIntakeQuestionsAttribute()/
                // getIntakeRequiredDocumentsAttribute()/
                // getNeedsDomainSearchAttribute()/
                // getNameSearchEntityTypeAttribute()). A partial select
                // that omits any of these silently makes the accessors
                // return [] / false / null (attribute missing reads as
                // null), not an error — easy to get wrong without
                // noticing. $appends on both models is what actually
                // makes these four serialize into the JSON at all.
                ->with('serviceType:id,name,slug,intake_schema')
                ->orderBy('sort_order')
                ->orderBy('name')
                ->get(['id', 'service_type_id', 'name', 'icon', 'description', 'price', 'intake_schema', 'search_override']),
            // For the services track only — lets a client attach the
            // order to an in-progress business registration instead of
            // ordering it standalone. `status` isn't a real column
            // anymore (dropped in 2026_08_03_020000_drop_order_tracking_
            // columns_from_engagements_table); Engagement::scopeOpen()
            // is the model's replacement, rolled up from serviceOrders.
            'engagements' => $client->engagements()
                ->open()
                ->with('serviceOrders:id,engagement_id,status')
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