<?php

namespace Database\Seeders;

use App\Models\Advisor;
use App\Models\Client;
use App\Models\Engagement;
use App\Models\Location;
use App\Models\Package;
use App\Models\Service;
use App\Models\ServiceOrder;
use Illuminate\Database\Seeder;

/**
 * Retired VirtualAddressOrder/virtual_address_orders — this now creates
 * ServiceOrder rows scoped to services under the 'virtual-address'
 * ServiceType, mirroring Admin\VirtualAddressOrderController::store().
 * plan/location_id/dates/auto_renew/mail_forwarding_enabled all live in
 * details now; Location itself is untouched, still a real table, just
 * referenced by ID inside details instead of a dedicated FK column.
 */
class VirtualAddressOrderSeeder extends Seeder
{
    public function run(): void
    {
        // Same randomization range the original seeder used —
        // pending_payment is handled separately below for unpaid
        // engagements, matching the original's ternary rather than
        // being part of this random pool.
        $statuses = ['active', 'expiring_soon', 'expired', 'cancelled'];

        $advisors = Advisor::all();
        $locations = Location::where('is_active', true)->get();
        $virtualAddressServices = Service::whereHas('serviceType', fn ($q) => $q->where('slug', 'virtual-address'))->get();

        if ($virtualAddressServices->isEmpty()) {
            return;
        }

        // One order per virtual-address engagement, reusing the package
        // the client chose — its billing_cycle still maps 1:1 onto the
        // plan value, just stored at details.plan instead of a column.
        $engagements = Engagement::whereHas('package', function ($query) {
            $query->where('service_type', 'virtual_address');
        })->with('package')->get();

        foreach ($engagements as $engagement) {
            $status = $engagement->paid ? fake()->randomElement($statuses) : 'pending_payment';
            $months = $this->planMonths($engagement->package->billing_cycle);
            $service = $virtualAddressServices->random();
            $isCoarse = in_array($status, ['pending_payment', 'cancelled'], true);

            $startDate = $status === 'pending_payment' ? null : now()->subDays(fake()->numberBetween(0, 60));
            $endDate = $startDate?->copy()->addMonths($months);

            ServiceOrder::create([
                'client_id' => $engagement->client_id,
                'engagement_id' => $engagement->id,
                'advisor_id' => $advisors->isNotEmpty() ? $advisors->random()->id : null,
                'service_id' => $service->id,
                'status' => $isCoarse ? $status : 'in_progress',
                'amount' => $engagement->amount,
                'paid' => $engagement->paid,
                'notes' => $status === 'cancelled' ? 'Cancelled at client request.' : null,
                'details' => [
                    'sub_status' => $status,
                    'plan' => $engagement->package->billing_cycle,
                    'location_id' => $locations->isNotEmpty() ? $locations->random()->id : null,
                    'mail_forwarding_enabled' => fake()->boolean(60),
                    'start_date' => $startDate?->toDateString(),
                    'end_date' => $endDate?->toDateString(),
                    'auto_renew' => $status === 'active' ? fake()->boolean(50) : false,
                ],
            ]);
        }

        // A few standalone orders bought without a registration
        // engagement — the case the original migration's own comment
        // called out explicitly.
        $virtualAddressPackages = Package::where('service_type', 'virtual_address')->get();

        foreach (Client::inRandomOrder()->take(3)->get() as $client) {
            $package = $virtualAddressPackages->isNotEmpty() ? $virtualAddressPackages->random() : null;
            $plan = $package?->billing_cycle ?? 'annual';
            $months = $this->planMonths($plan);
            $startDate = now()->subDays(fake()->numberBetween(0, 30));
            $service = $virtualAddressServices->random();
            $amount = $package?->price ?? $service->price;
            // Quote-per-job services/packages (price nullable) have no
            // amount to have paid yet — an order can't be "paid" against
            // an amount that doesn't exist. Falls back to pending_payment
            // so PaymentSeeder's `if (! $order->paid ...)` skip applies.
            $isQuotePending = $amount === null;

            ServiceOrder::create([
                'client_id' => $client->id,
                'engagement_id' => null,
                'advisor_id' => $advisors->isNotEmpty() ? $advisors->random()->id : null,
                'service_id' => $service->id,
                'status' => $isQuotePending ? 'pending_payment' : 'in_progress',
                'amount' => $amount,
                'paid' => ! $isQuotePending,
                'details' => [
                    'sub_status' => $isQuotePending ? 'pending_payment' : 'active',
                    'plan' => $plan,
                    'location_id' => $locations->isNotEmpty() ? $locations->random()->id : null,
                    'mail_forwarding_enabled' => fake()->boolean(60),
                    'start_date' => $startDate->toDateString(),
                    'end_date' => $startDate->copy()->addMonths($months)->toDateString(),
                    'auto_renew' => fake()->boolean(50),
                ],
            ]);
        }
    }

    /**
     * Plan length in months, keyed by billing_cycle / plan value.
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