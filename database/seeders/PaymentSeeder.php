<?php

namespace Database\Seeders;

use App\Models\Advisor;
use App\Models\Engagement;
use App\Models\Payment;
use App\Models\ServiceOrder;
use Illuminate\Database\Seeder;

/**
 * BrandingOrder/VirtualAddressOrder/DigitalMarketingOrder were retired
 * into ServiceOrder (see the service-order unification design doc) —
 * Payment::PAYABLE_TYPES now only has 'engagement' and 'service-order'.
 * One ServiceOrder loop covers what used to be three separate model
 * loops, since every legacy order type creates a ServiceOrder row now.
 */
class PaymentSeeder extends Seeder
{
    private array $providers = ['paystack', 'bank_transfer'];
    private $advisors;

    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $this->advisors = Advisor::all();

        $this->seedFor(Engagement::all(), Engagement::class);
        $this->seedFor(ServiceOrder::all(), ServiceOrder::class);
    }

    /**
     * Shared across both payable types — Engagement and ServiceOrder
     * both expose the same paid/amount/client_id/reference shape, so
     * one loop covers both via the polymorphic payable_type/payable_id
     * columns.
     */
    private function seedFor($orders, string $payableType): void
    {
        foreach ($orders as $order) {
            // Not every order has reached the payment stage yet.
            if (! $order->paid && fake()->boolean(70)) {
                continue;
            }

            // Belt-and-braces: a Payment row is meaningless without an
            // amount, regardless of how the order ended up paid=true with
            // no amount set (e.g. a quote-per-job order that was never
            // properly quoted). payments.amount is NOT NULL by design.
            if ($order->amount === null) {
                continue;
            }

            $provider = fake()->randomElement($this->providers);
            $status = $order->paid ? 'success' : fake()->randomElement(['pending', 'failed']);
            $isConfirmedBankTransfer = $provider === 'bank_transfer' && $status === 'success';

            // No manual 'reference' — Payment already generates PAY-###
            // via HasReference; the original seeder's manual sprintf()
            // was redundant with the trait even before this rewrite,
            // same cleanup already applied to the other rewritten
            // seeders this session.
            Payment::create([
                'transaction_ref' => 'FORM_' . strtoupper(str_replace('-', '', $order->reference)) . '_' . fake()->unique()->numberBetween(1000, 9999),
                'client_id' => $order->client_id,
                'payable_type' => $payableType,
                'payable_id' => $order->id,
                'amount' => $order->amount,
                'type' => 'full',
                'provider' => $provider,
                'status' => $status,
                'confirmed_by' => $isConfirmedBankTransfer && $this->advisors->isNotEmpty() ? $this->advisors->random()->id : null,
                'confirmed_at' => $isConfirmedBankTransfer ? now()->subDays(fake()->numberBetween(0, 15)) : null,
                'paid_at' => $status === 'success' ? now()->subDays(fake()->numberBetween(0, 20)) : null,
            ]);
        }
    }
}