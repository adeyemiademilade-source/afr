<?php

namespace Database\Seeders;

use App\Models\Advisor;
use App\Models\DigitalMarketingOrder;
use App\Models\Engagement;
use Illuminate\Database\Seeder;

class DigitalMarketingOrderSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $statuses = ['pending_payment', 'onboarding', 'in_progress', 'paused', 'completed', 'cancelled'];
        $advisors = Advisor::all();
        $reference = 1;

        $engagements = Engagement::whereHas('package', function ($query) {
            $query->where('service_type', 'digital_marketing');
        })->with('package')->get();

        foreach ($engagements as $engagement) {
            $isOneTime = $engagement->package->billing_cycle === 'one_time';

            DigitalMarketingOrder::create([
                'reference' => sprintf('DMK-%03d', $reference++),
                'client_id' => $engagement->client_id,
                'engagement_id' => $engagement->id,
                'advisor_id' => $advisors->random()->id,
                'package_id' => $engagement->package_id,
                'status' => fake()->randomElement($statuses),
                'amount' => $engagement->amount,
                'paid' => $engagement->paid,
                'start_date' => now()->subDays(fake()->numberBetween(0, 60)),
                'end_date' => $isOneTime ? null : now()->addDays(fake()->numberBetween(10, 90)),
                'scope' => fake()->sentence(14),
            ]);
        }
    }
}
