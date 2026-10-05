<?php

namespace Database\Seeders;

use App\Models\Advisor;
use App\Models\Client;
use App\Models\Service;
use App\Models\ServiceOrder;
use Illuminate\Database\Seeder;

/**
 * Sample hosting orders for the admin Hosting Services module — same
 * pattern as BrandingOrderSeeder: plain ServiceOrder rows scoped to the
 * hosting Service slugs (see Admin\HostingServiceController::
 * SERVICE_SLUGS), with the lifecycle status and hosting-specific fields
 * (domain, server, renewal date) held in details rather than a dedicated
 * table. Covers every lifecycle status, including one deliberately
 * renewing within 7 days so the index page's "Renewing within 7 days"
 * stat has something to show.
 */
class HostingServiceOrderSeeder extends Seeder
{
    private const SERVICE_SLUGS = [
        'standard-web-hosting',
        'basic-hosting',
        'standard-hosting',
        'business-hosting',
    ];

    public function run(): void
    {
        $advisors = Advisor::all();
        $hostingServices = Service::whereIn('slug', self::SERVICE_SLUGS)->get()->keyBy('slug');
        $clients = Client::orderBy('id')->take(5)->get();

        if ($clients->isEmpty() || $hostingServices->isEmpty()) {
            return;
        }

        // [service slug, sub_status, domain, server, renews_at offset in
        // days from today (negative = already passed), notes]
        $scenarios = [
            ['basic-hosting', 'active', 'brightpathng.com', 'ns1.dasformation.com', 65, null],
            ['standard-hosting', 'active', 'lagoscraftmarket.com.ng', 'ns2.dasformation.com', 5, null],
            ['business-hosting', 'suspended', 'novaconsultinggroup.com', 'ns1.dasformation.com', -12, 'Suspended — payment overdue, client contacted.'],
            ['standard-web-hosting', 'pending_payment', null, null, null, null],
            ['basic-hosting', 'expired', 'oldtradeventures.com.ng', 'ns3.dasformation.com', -35, null],
        ];

        foreach ($scenarios as $index => [$slug, $subStatus, $domain, $server, $renewOffsetDays, $notes]) {
            $client = $clients[$index] ?? $clients->random();
            $service = $hostingServices[$slug] ?? null;

            if (! $service) {
                continue;
            }

            $isCoarse = in_array($subStatus, ['pending_payment', 'cancelled'], true);

            ServiceOrder::create([
                'client_id' => $client->id,
                'advisor_id' => $advisors->isNotEmpty() ? $advisors->random()->id : null,
                'service_id' => $service->id,
                'status' => $isCoarse ? $subStatus : 'in_progress',
                'amount' => $service->price,
                'paid' => ! $isCoarse,
                'notes' => $notes,
                'details' => [
                    'sub_status' => $subStatus,
                    'domain' => $domain,
                    'server' => $server,
                    'renews_at' => $renewOffsetDays !== null ? now()->addDays($renewOffsetDays)->toDateString() : null,
                    'auto_renew' => $subStatus === 'active',
                    'answers' => $domain === null ? ['domain_status' => "I'm registering one as part of this order"] : ['domain_status' => 'I already have a domain'],
                ],
            ]);
        }
    }
}
