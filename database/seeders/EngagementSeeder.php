<?php

namespace Database\Seeders;

use App\Models\Advisor;
use App\Models\Client;
use App\Models\Engagement;
use App\Models\Package;
use App\Models\ServiceOrder;
use Illuminate\Database\Seeder;

class EngagementSeeder extends Seeder
{
    protected array $slaStatuses = ['on_track', 'at_risk', 'breached'];

    /**
     * Coarse ServiceOrder statuses — each service in a seeded package's
     * bundle gets its own, independently randomized, since a real case can
     * have some filings done and others still pending.
     */
    protected array $orderStatuses = ['pending_payment', 'in_progress', 'completed', 'cancelled'];

    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $advisors = Advisor::all();
        $packages = Package::with('services')->get();
        $clients = Client::all();
        $reference = 1;

        if ($clients->isEmpty() || $packages->isEmpty()) {
            return;
        }

        $makeEngagement = function (Client $client, Package $package) use (&$reference, $advisors) {
            if ($package->services->isEmpty()) {
                return;
            }

            $advisor = $advisors->random();

            $engagement = Engagement::create([
                'reference' => sprintf('ENG-%03d', $reference++),
                'client_id' => $client->id,
                'advisor_id' => $advisor->id,
                'package_id' => $package->id,
                'sla_status' => fake()->randomElement($this->slaStatuses),
            ]);

            foreach ($package->services as $service) {
                $unitPrice = $service->pivot->price_override ?? $service->price;
                $status = fake()->randomElement($this->orderStatuses);

                ServiceOrder::create([
                    'client_id' => $client->id,
                    'engagement_id' => $engagement->id,
                    'advisor_id' => $advisor->id,
                    'service_id' => $service->id,
                    'status' => $status,
                    'amount' => $unitPrice * $service->pivot->quantity,
                    'paid' => $status === 'pending_payment' ? fake()->boolean(30) : true,
                    'details' => [
                        'documents_required' => fake()->numberBetween(1, 3),
                    ],
                ]);
            }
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

        // Then layer on realistic variety: 0–2 additional engagements per
        // client, picked from the full catalog at random.
        foreach ($clients as $client) {
            $extra = fake()->numberBetween(0, 2);

            for ($j = 0; $j < $extra; $j++) {
                $makeEngagement($client, $packages->random());
            }
        }
    }
}