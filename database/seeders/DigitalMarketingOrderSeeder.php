<?php

namespace Database\Seeders;

use App\Models\Advisor;
use App\Models\Engagement;
use App\Models\Service;
use App\Models\ServiceOrder;
use Illuminate\Database\Seeder;

/**
 * Retired DigitalMarketingOrder/digital_marketing_orders — this now
 * creates ServiceOrder rows scoped to services under the
 * 'digital-marketing' ServiceType, mirroring
 * Admin\DigitalMarketingOrderController::store(). billing_cycle/scope/
 * dates live in details, not dedicated columns. 'completed' is
 * deliberately still a valid top-level status value (unlike branding's
 * statuses, service_orders' enum already has it), so it passes through
 * unmapped — same rule the admin controller applies.
 */
class DigitalMarketingOrderSeeder extends Seeder
{
    public function run(): void
    {
        // Same randomization range the original seeder used.
        $statuses = ['pending_payment', 'onboarding', 'in_progress', 'paused', 'completed', 'cancelled'];
        $advisors = Advisor::all();

        $digitalMarketingServices = Service::whereHas('serviceType', fn ($q) => $q->where('slug', 'digital-marketing'))->get();

        if ($digitalMarketingServices->isEmpty()) {
            return;
        }

        $engagements = Engagement::whereHas('package', function ($query) {
            $query->where('service_type', 'digital_marketing');
        })->with('package')->get();

        foreach ($engagements as $engagement) {
            $isOneTime = $engagement->package->billing_cycle === 'one_time';
            $status = fake()->randomElement($statuses);
            $service = $digitalMarketingServices->random();
            $isCoarse = in_array($status, ['pending_payment', 'cancelled', 'completed'], true);

            ServiceOrder::create([
                'client_id' => $engagement->client_id,
                'engagement_id' => $engagement->id,
                'advisor_id' => $advisors->isNotEmpty() ? $advisors->random()->id : null,
                'service_id' => $service->id,
                'status' => $isCoarse ? $status : 'in_progress',
                'amount' => $engagement->amount,
                'paid' => $engagement->paid,
                'details' => [
                    'sub_status' => $status,
                    'billing_cycle' => $isOneTime ? 'one_time' : 'monthly',
                    'start_date' => now()->subDays(fake()->numberBetween(0, 60))->toDateString(),
                    'end_date' => $isOneTime ? null : now()->addDays(fake()->numberBetween(10, 90))->toDateString(),
                    'scope' => fake()->sentence(14),
                ],
            ]);
        }
    }
}