<?php

namespace Database\Seeders;

use App\Models\Advisor;
use App\Models\BrandingOrder;
use App\Models\Client;
use App\Models\Engagement;
use App\Models\Package;
use Illuminate\Database\Seeder;

class BrandingOrderSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $statuses = ['pending_payment', 'in_progress', 'in_review', 'revision_requested', 'approved', 'delivered', 'cancelled'];

        $advisors = Advisor::all();
        $brandingPackages = Package::where('service_type', 'branding')->get();
        $reference = 1;

        // One order per branding-package engagement, reusing the same
        // package the client chose when the engagement was created.
        $engagements = Engagement::whereHas('package', function ($query) {
            $query->where('service_type', 'branding');
        })->with('package')->get();

        foreach ($engagements as $engagement) {
            $status = fake()->randomElement($statuses);

            BrandingOrder::create([
                'reference' => sprintf('BRD-%03d', $reference++),
                'client_id' => $engagement->client_id,
                'engagement_id' => $engagement->id,
                'advisor_id' => $advisors->random()->id,
                'package_id' => $engagement->package_id,
                'status' => $status,
                'amount' => $engagement->amount,
                'paid' => $engagement->paid,
                'revisions_included' => 2,
                'revisions_used' => fake()->numberBetween(0, 2),
                'brief' => fake()->sentence(12),
                'deliverable_path' => $status === 'delivered' ? 'branding/' . fake()->uuid() . '.zip' : null,
                'delivered_at' => $status === 'delivered' ? now()->subDays(fake()->numberBetween(0, 20)) : null,
                'due_date' => now()->addDays(fake()->numberBetween(-5, 30)),
            ]);
        }

        // A few standalone orders bought without a registration engagement.
        // Skipped if there's no dedicated branding package in the catalog
        // (the current PackageSeeder ships 3 general bundles, none tagged
        // service_type = 'branding').
        if ($brandingPackages->isNotEmpty()) {
            foreach (Client::inRandomOrder()->take(3)->get() as $client) {
                $package = $brandingPackages->random();

                BrandingOrder::create([
                    'reference' => sprintf('BRD-%03d', $reference++),
                    'client_id' => $client->id,
                    'engagement_id' => null,
                    'advisor_id' => $advisors->random()->id,
                    'package_id' => $package->id,
                    'status' => 'in_progress',
                    'amount' => $package->price,
                    'paid' => true,
                    'revisions_included' => 2,
                    'revisions_used' => 0,
                    'brief' => fake()->sentence(12),
                    'due_date' => now()->addDays(fake()->numberBetween(5, 20)),
                ]);
            }
        }
    }
}
