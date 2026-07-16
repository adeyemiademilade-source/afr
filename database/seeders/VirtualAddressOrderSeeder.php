<?php

namespace Database\Seeders;

use App\Models\Advisor;
use App\Models\Client;
use App\Models\Engagement;
use App\Models\Location;
use App\Models\Package;
use App\Models\VirtualAddressOrder;
use Illuminate\Database\Seeder;

class VirtualAddressOrderSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $statuses = ['active', 'expiring_soon', 'expired', 'cancelled'];

        $advisors = Advisor::all();
        $locations = Location::where('is_active', true)->get();
        $virtualAddressPackages = Package::where('service_type', 'virtual_address')->get();
        $reference = 1;

        // One order per virtual-address engagement, reusing the package the
        // client chose — its billing_cycle maps 1:1 onto the plan enum.
        // Same shape as BrandingOrderSeeder / DigitalMarketingOrderSeeder.
        $engagements = Engagement::whereHas('package', function ($query) {
            $query->where('service_type', 'virtual_address');
        })->with('package')->get();

        foreach ($engagements as $engagement) {
            $status = $engagement->paid ? fake()->randomElement($statuses) : 'pending_payment';
            $months = $this->planMonths($engagement->package->billing_cycle);

            $startDate = $status === 'pending_payment' ? null : now()->subDays(fake()->numberBetween(0, 60));
            $endDate = $startDate?->copy()->addMonths($months);

            VirtualAddressOrder::create([
                'reference' => sprintf('VAD-%03d', $reference++),
                'client_id' => $engagement->client_id,
                'engagement_id' => $engagement->id,
                'advisor_id' => $advisors->random()->id,
                'location_id' => $locations->isNotEmpty() ? $locations->random()->id : null,
                'plan' => $engagement->package->billing_cycle,
                'status' => $status,
                'mail_forwarding_enabled' => fake()->boolean(60),
                'amount' => $engagement->amount,
                'paid' => $engagement->paid,
                'start_date' => $startDate,
                'end_date' => $endDate,
                'auto_renew' => $status === 'active' ? fake()->boolean(50) : false,
                'notes' => $status === 'cancelled' ? 'Cancelled at client request.' : null,
            ]);
        }

        // A few standalone orders bought without a registration engagement —
        // the case the migration's own comment calls out explicitly.
        foreach (Client::inRandomOrder()->take(3)->get() as $client) {
            $package = $virtualAddressPackages->random();
            $months = $this->planMonths($package->billing_cycle);
            $startDate = now()->subDays(fake()->numberBetween(0, 30));

            VirtualAddressOrder::create([
                'reference' => sprintf('VAD-%03d', $reference++),
                'client_id' => $client->id,
                'engagement_id' => null,
                'advisor_id' => $advisors->random()->id,
                'location_id' => $locations->isNotEmpty() ? $locations->random()->id : null,
                'plan' => $package->billing_cycle,
                'status' => 'active',
                'mail_forwarding_enabled' => fake()->boolean(60),
                'amount' => $package->price,
                'paid' => true,
                'start_date' => $startDate,
                'end_date' => $startDate->copy()->addMonths($months),
                'auto_renew' => fake()->boolean(50),
            ]);
        }
    }

    /**
     * Plan length in months, keyed by billing_cycle / plan enum value.
     */
    private function planMonths(string $billingCycle): int
    {
        return match ($billingCycle) {
            'monthly' => 1,
            'quarterly' => 3,
            default => 12,
        };
    }
}
