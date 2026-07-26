<?php

namespace Database\Seeders;

use App\Models\Advisor;
use App\Models\BrandingOrder;
use App\Models\DigitalMarketingOrder;
use App\Models\Engagement;
use App\Models\Payment;
use App\Models\VirtualAddressOrder;
use Illuminate\Database\Seeder;

class PaymentSeeder extends Seeder
{
    private array $providers = ['paystack', 'bank_transfer'];
    private $advisors;
    private int $reference = 1;

    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $this->advisors = Advisor::all();

        $this->seedFor(Engagement::all(), Engagement::class);
        $this->seedFor(BrandingOrder::all(), BrandingOrder::class);
        $this->seedFor(VirtualAddressOrder::all(), VirtualAddressOrder::class);
        $this->seedFor(DigitalMarketingOrder::all(), DigitalMarketingOrder::class);
    }

    /**
     * Shared across all four payable types — each order model exposes the
     * same paid/amount/client_id/reference shape, so one loop covers all
     * of them via the polymorphic payable_type/payable_id columns.
     */
    private function seedFor($orders, string $payableType): void
    {
        foreach ($orders as $order) {
            // Not every order has reached the payment stage yet.
            if (! $order->paid && fake()->boolean(70)) {
                continue;
            }

            $provider = fake()->randomElement($this->providers);
            $status = $order->paid ? 'success' : fake()->randomElement(['pending', 'failed']);
            $isConfirmedBankTransfer = $provider === 'bank_transfer' && $status === 'success';

            Payment::create([
                'reference' => sprintf('PAY-%03d', $this->reference++),
                'transaction_ref' => 'FORM_' . strtoupper(str_replace('-', '', $order->reference)) . '_' . fake()->unique()->numberBetween(1000, 9999),
                'client_id' => $order->client_id,
                'payable_type' => $payableType,
                'payable_id' => $order->id,
                'amount' => $order->amount,
                'type' => 'full',
                'provider' => $provider,
                'status' => $status,
                'confirmed_by' => $isConfirmedBankTransfer ? $this->advisors->random()->id : null,
                'confirmed_at' => $isConfirmedBankTransfer ? now()->subDays(fake()->numberBetween(0, 15)) : null,
                'paid_at' => $status === 'success' ? now()->subDays(fake()->numberBetween(0, 20)) : null,
            ]);
        }
    }
}