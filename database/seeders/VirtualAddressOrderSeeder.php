<?php

namespace Database\Seeders;

use App\Models\Advisor;
use App\Models\Engagement;
use App\Models\VirtualAddressOrder;
use Illuminate\Database\Seeder;

class VirtualAddressOrderSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $cities = ['Lagos', 'Abuja', 'Port Harcourt'];
        $advisors = Advisor::all();
        $reference = 1;

        $engagements = Engagement::whereHas('package', function ($query) {
            $query->where('service_type', 'virtual_address');
        })->with('package')->get();

        foreach ($engagements as $engagement) {
            $daysOffset = fake()->numberBetween(-10, 300);

            // Status derived from payment state and the computed end_date,
            // same reasoning as ComplianceObligationSeeder — avoids picking
            // a status that contradicts the dates sitting next to it.
            $status = match (true) {
                ! $engagement->paid => 'pending_payment',
                $daysOffset < 0 => 'expired',
                $daysOffset <= 14 => 'expiring_soon',
                default => 'active',
            };

            $city = fake()->randomElement($cities);

            VirtualAddressOrder::create([
                'reference' => sprintf('VAD-%03d', $reference++),
                'client_id' => $engagement->client_id,
                'engagement_id' => $engagement->id,
                'advisor_id' => $advisors->random()->id,
                'package_id' => $engagement->package_id,
                'status' => $status,
                'address_line' => fake()->numberBetween(1, 40) . ', ' . fake()->streetName() . ' Street',
                'city' => $city,
                'state' => $city === 'Abuja' ? 'FCT' : $city . ' State',
                'mail_forwarding_enabled' => fake()->boolean(60),
                'amount' => $engagement->amount,
                'paid' => $engagement->paid,
                'start_date' => now()->subDays(fake()->numberBetween(10, 60)),
                'end_date' => now()->addDays($daysOffset),
                'auto_renew' => fake()->boolean(40),
            ]);
        }
    }
}
