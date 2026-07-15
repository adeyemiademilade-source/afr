<?php

namespace Database\Seeders;

use App\Models\Advisor;
use App\Models\Document;
use App\Models\Engagement;
use Illuminate\Database\Seeder;

class DocumentSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $docTypes = [
            'National ID', 'Utility Bill', 'Passport',
            "Driver's License", 'CAC Form 1.1', 'Memorandum & Articles',
        ];
        $statuses = ['pending', 'approved', 'rejected'];

        $advisors = Advisor::all();
        $reference = 1;

        foreach (Engagement::all() as $engagement) {
            $count = fake()->numberBetween(0, 3);

            for ($d = 0; $d < $count; $d++) {
                $status = fake()->randomElement($statuses);

                Document::create([
                    'reference' => sprintf('DOC-%03d', $reference++),
                    'client_id' => $engagement->client_id,
                    'engagement_id' => $engagement->id,
                    'type' => fake()->randomElement($docTypes),
                    'file_path' => 'documents/' . fake()->uuid() . '.pdf',
                    'original_filename' => fake()->word() . '.pdf',
                    'mime_type' => 'application/pdf',
                    'size_bytes' => fake()->numberBetween(200_000, 4_000_000),
                    'status' => $status,
                    'rejection_reason' => $status === 'rejected'
                        ? 'Document image is unclear, please re-upload.'
                        : null,
                    'reviewed_by' => $status !== 'pending' ? $advisors->random()->id : null,
                    'reviewed_at' => $status !== 'pending'
                        ? now()->subDays(fake()->numberBetween(0, 10))
                        : null,
                ]);
            }
        }
    }
}
