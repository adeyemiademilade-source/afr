<?php

namespace Database\Seeders;

use App\Models\Advisor;
use App\Models\Client;
use App\Models\Engagement;
use App\Models\Package;
use Illuminate\Database\Seeder;

class EngagementSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $statuses = [
            'draft', 'pending_payment', 'payment_received', 'documents_requested',
            'documents_received', 'cac_submitted', 'cac_processing', 'cac_approved',
            'cac_rejected', 'completed', 'cancelled',
        ];

        $slaStatuses = ['on_track', 'at_risk', 'breached'];

        $advisors = Advisor::all();
        $packages = Package::all();
        $clients = Client::all();
        $reference = 1;

        if ($clients->isEmpty() || $packages->isEmpty()) {
            return;
        }

        $makeEngagement = function (Client $client, Package $package) use (
            &$reference, $advisors, $statuses, $slaStatuses
        ) {
            $requiredDocs = fake()->numberBetween(2, 6);

            return Engagement::create([
                'reference' => sprintf('ENG-%03d', $reference++),
                'client_id' => $client->id,
                'advisor_id' => $advisors->random()->id,
                'package_id' => $package->id,
                'status' => fake()->randomElement($statuses),
                'sla_status' => fake()->randomElement($slaStatuses),
                'amount' => $package->price,
                'paid' => fake()->boolean(80),
                'documents_required' => $requiredDocs,
                'documents_uploaded' => fake()->numberBetween(0, $requiredDocs),
            ]);
        };

        // Guaranteed coverage first: every package — including the
        // branding/virtual_address/digital_marketing bundles — gets at
        // least one engagement, so BrandingOrderSeeder,
        // VirtualAddressOrderSeeder, and DigitalMarketingOrderSeeder
        // always have real engagements to attach orders to, instead of
        // depending on random chance across Client::all().
        foreach ($packages as $package) {
            $makeEngagement($clients->random(), $package);
        }

        // Then layer on realistic variety: 0–2 additional engagements
        // per client, picked from the full catalog at random.
        foreach ($clients as $client) {
            $extra = fake()->numberBetween(0, 2);

            for ($j = 0; $j < $extra; $j++) {
                $makeEngagement($client, $packages->random());
            }
        }
    }
}
