<?php

namespace Database\Seeders;

use App\Models\Advisor;
use App\Models\Engagement;
use App\Models\Payment;
use Illuminate\Database\Seeder;

class PaymentSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $providers = ['paystack', 'bank_transfer'];
        $advisors = Advisor::all();
        $reference = 1;

        foreach (Engagement::all() as $engagement) {
            // Not every engagement has reached the payment stage yet.
            if (! $engagement->paid && fake()->boolean(70)) {
                continue;
            }

            $provider = fake()->randomElement($providers);
            $status = $engagement->paid ? 'success' : fake()->randomElement(['pending', 'failed']);
            $isConfirmedBankTransfer = $provider === 'bank_transfer' && $status === 'success';

            Payment::create([
                'reference' => sprintf('PAY-%03d', $reference++),
                'transaction_ref' => 'FORM_' . strtoupper(str_replace('-', '', $engagement->reference)) . '_' . fake()->unique()->numberBetween(1000, 9999),
                'client_id' => $engagement->client_id,
                'engagement_id' => $engagement->id,
                'amount' => $engagement->amount,
                'type' => 'full',
                'provider' => $provider,
                'status' => $status,
                'confirmed_by' => $isConfirmedBankTransfer ? $advisors->random()->id : null,
                'confirmed_at' => $isConfirmedBankTransfer ? now()->subDays(fake()->numberBetween(0, 15)) : null,
                'paid_at' => $status === 'success' ? now()->subDays(fake()->numberBetween(0, 20)) : null,
            ]);
        }
    }
}
