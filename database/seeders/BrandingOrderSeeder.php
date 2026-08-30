<?php

namespace Database\Seeders;

use App\Models\Advisor;
use App\Models\Client;
use App\Models\Engagement;
use App\Models\Service;
use App\Models\ServiceOrder;
use Illuminate\Database\Seeder;

/**
 * Retired BrandingOrder/branding_orders — this now creates ServiceOrder
 * rows scoped to services under the 'branding' ServiceType, mirroring
 * Admin\BrandingOrderController::store(). The rich workflow status
 * (in_review, revision_requested, approved, delivered) lives at
 * details.sub_status, not the top-level status column, which only
 * supports pending_payment/in_progress/completed/cancelled — same
 * collapse rule the admin controller applies. See the service-order
 * unification design doc.
 */
class BrandingOrderSeeder extends Seeder
{
    public function run(): void
    {
        // Same randomization range the original seeder used.
        $statuses = ['pending_payment', 'in_progress', 'in_review', 'revision_requested', 'approved', 'delivered', 'cancelled'];

        $advisors = Advisor::all();
        $brandingServices = Service::whereHas('serviceType', fn ($q) => $q->where('slug', 'branding'))->get();

        if ($brandingServices->isEmpty()) {
            // No seeded branding services to attach to — nothing to do.
            // Shouldn't happen post-cutover (ServiceSeeder ships several),
            // but this mirrors the original's defensive package-emptiness
            // check rather than assuming the catalog is always populated.
            return;
        }

        // One order per branding-package engagement — Engagement/Package
        // are untouched by the unification, only the companion order
        // type (BrandingOrder -> ServiceOrder) changed.
        $engagements = Engagement::whereHas('package', function ($query) {
            $query->where('service_type', 'branding');
        })->get();

        foreach ($engagements as $engagement) {
            $status = fake()->randomElement($statuses);
            $service = $brandingServices->random();
            $isCoarse = in_array($status, ['pending_payment', 'cancelled'], true);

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
                    'revisions_included' => 2,
                    'revisions_used' => fake()->numberBetween(0, 2),
                    'brief' => fake()->sentence(12),
                    'deliverable_path' => $status === 'delivered' ? 'branding/' . fake()->uuid() . '.zip' : null,
                    'delivered_at' => $status === 'delivered'
                        ? now()->subDays(fake()->numberBetween(0, 20))->toDateTimeString()
                        : null,
                    'due_date' => now()->addDays(fake()->numberBetween(-5, 30))->toDateString(),
                ],
            ]);
        }

        // A few standalone orders bought without a registration
        // engagement. No package-emptiness guard needed here anymore —
        // the top-of-method check above already covers it, and unlike
        // the retired Package-based version, the branding Service
        // catalog is populated by ServiceSeeder regardless of what
        // PackageSeeder ships.
        foreach (Client::inRandomOrder()->take(3)->get() as $client) {
            $service = $brandingServices->random();
            // Quote-per-job services (services.price nullable) have no
            // amount to have paid yet — an order can't be "paid" against
            // an amount that doesn't exist. Falls back to pending_payment
            // so PaymentSeeder's `if (! $order->paid ...)` skip applies.
            $isQuotePending = $service->price === null;

            ServiceOrder::create([
                'client_id' => $client->id,
                'engagement_id' => null,
                'advisor_id' => $advisors->isNotEmpty() ? $advisors->random()->id : null,
                'service_id' => $service->id,
                'status' => $isQuotePending ? 'pending_payment' : 'in_progress',
                'amount' => $service->price,
                'paid' => ! $isQuotePending,
                'details' => [
                    'sub_status' => $isQuotePending ? 'pending_payment' : 'in_progress',
                    'revisions_included' => 2,
                    'revisions_used' => 0,
                    'brief' => fake()->sentence(12),
                    'due_date' => now()->addDays(fake()->numberBetween(5, 20))->toDateString(),
                ],
            ]);
        }
    }
}