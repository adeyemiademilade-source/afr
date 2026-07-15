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
        $reference = 1;

        foreach (Client::all() as $client) {
            $numEngagements = fake()->numberBetween(1, 3);

            for ($j = 0; $j < $numEngagements; $j++) {
                $package = $packages->random();
                $requiredDocs = fake()->numberBetween(2, 6);

                Engagement::create([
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
            }
        }
    }
}
