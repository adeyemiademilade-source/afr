<?php

namespace Database\Seeders;

use App\Models\Advisor;
use App\Models\Document;
use App\Models\Engagement;
use App\Models\ServiceOrder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Seeder;
use Illuminate\Support\Collection;

/**
 * Document.documentable is now polymorphic (Engagement or ServiceOrder —
 * see the service-order unification design doc); engagement_id was
 * dropped. Seeds documents against both, not just Engagements, so the
 * admin document depository (Admin\DocumentController) has realistic
 * coverage across every order type when demoed, not just business
 * registrations.
 */
class DocumentSeeder extends Seeder
{
    public function run(): void
    {
        $docTypes = [
            'National ID', 'Utility Bill', 'Passport',
            "Driver's License", 'CAC Form 1.1', 'Memorandum & Articles',
        ];
        $statuses = ['pending', 'approved', 'rejected'];

        $advisors = Advisor::all();

        foreach (Engagement::all() as $engagement) {
            $this->seedFor($engagement, $docTypes, $statuses, $advisors);
        }

        foreach (ServiceOrder::all() as $serviceOrder) {
            $this->seedFor($serviceOrder, $docTypes, $statuses, $advisors);
        }
    }

    private function seedFor(Model $documentable, array $docTypes, array $statuses, Collection $advisors): void
    {
        $count = fake()->numberBetween(0, 3);

        for ($d = 0; $d < $count; $d++) {
            $status = fake()->randomElement($statuses);

            // No manual 'reference' — Document already generates DOC-###
            // via HasReference; setting it here would just fight that
            // (the original seeder's manual sprintf() was redundant with
            // the trait even before this rewrite).
            Document::create([
                'client_id' => $documentable->client_id,
                'documentable_type' => get_class($documentable),
                'documentable_id' => $documentable->id,
                'type' => fake()->randomElement($docTypes),
                'file_path' => 'documents/' . fake()->uuid() . '.pdf',
                'original_filename' => fake()->word() . '.pdf',
                'mime_type' => 'application/pdf',
                'size_bytes' => fake()->numberBetween(200_000, 4_000_000),
                'status' => $status,
                'rejection_reason' => $status === 'rejected'
                    ? 'Document image is unclear, please re-upload.'
                    : null,
                'reviewed_by' => $status !== 'pending' && $advisors->isNotEmpty() ? $advisors->random()->id : null,
                'reviewed_at' => $status !== 'pending'
                    ? now()->subDays(fake()->numberBetween(0, 10))
                    : null,
            ]);
        }
    }
}