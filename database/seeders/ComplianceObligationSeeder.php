<?php

namespace Database\Seeders;

use App\Models\Client;
use App\Models\ComplianceObligation;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class ComplianceObligationSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $types = ['annual_returns', 'vat_return', 'paye_remittance', 'tcc_renewal'];
        $reference = 1 + (int) ComplianceObligation::query()
            ->max(DB::raw("substring(reference from 'OBL-(\\d+)')::int"));

        foreach (Client::all() as $client) {
            $count = fake()->numberBetween(0, 2);

            for ($o = 0; $o < $count; $o++) {
                // Negative offset = already overdue, matching MOCK_OBLIGATIONS' daysLeft.
                $daysOffset = fake()->numberBetween(-10, 90);
                $dueDate = now()->addDays($daysOffset);

                $status = match (true) {
                    $daysOffset < 0 => 'overdue',
                    $daysOffset <= 14 => 'due_soon',
                    default => 'upcoming',
                };

                ComplianceObligation::create([
                    'reference' => sprintf('OBL-%03d', $reference++),
                    'client_id' => $client->id,
                    'engagement_id' => $client->engagements()->inRandomOrder()->value('id'),
                    'type' => fake()->randomElement($types),
                    'due_date' => $dueDate,
                    'status' => $status,
                    'reminder_count' => fake()->numberBetween(0, 3),
                    'last_reminder_sent_at' => fake()->optional()->dateTimeBetween('-10 days', 'now'),
                ]);
            }
        }
    }
}