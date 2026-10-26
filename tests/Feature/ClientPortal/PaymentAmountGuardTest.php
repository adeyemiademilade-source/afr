<?php

namespace Tests\Feature\ClientPortal;

use App\Models\Payment;
use App\Models\Service;
use Tests\TestCase;

/**
 * "Success" from Paystack is not enough to mark an order paid — the amount
 * and currency must match what we asked it to charge — and a package line
 * with no price must stay "awaiting quote" rather than collapse to 0.
 */
class PaymentAmountGuardTest extends TestCase
{
    public function test_a_matching_amount_and_currency_passes(): void
    {
        $payment = new Payment(['amount' => 5000]);

        $this->assertNull($payment->gatewayMismatch(['amount' => 500000, 'currency' => 'NGN']));
    }

    public function test_a_short_amount_is_a_mismatch(): void
    {
        $payment = new Payment(['amount' => 5000]);

        $this->assertStringContainsString('amount mismatch', $payment->gatewayMismatch(['amount' => 100, 'currency' => 'NGN']));
        $this->assertStringContainsString('amount mismatch', $payment->gatewayMismatch(['currency' => 'NGN']));
    }

    public function test_a_foreign_currency_is_a_mismatch(): void
    {
        $payment = new Payment(['amount' => 5000]);

        $this->assertStringContainsString('currency mismatch', $payment->gatewayMismatch(['amount' => 500000, 'currency' => 'USD']));
    }

    public function test_an_unpriced_package_line_is_awaiting_quote_not_free(): void
    {
        $this->assertNull($this->line(price: null, override: null, qty: 2));
    }

    public function test_package_line_uses_override_then_price_times_quantity(): void
    {
        $this->assertEquals(6000, $this->line(price: 5000, override: 3000, qty: 2));
        $this->assertEquals(10000, $this->line(price: 5000, override: null, qty: 2));
    }

    public function test_an_explicit_zero_override_is_a_genuinely_free_line(): void
    {
        $this->assertEquals(0, $this->line(price: 5000, override: 0, qty: 1));
    }

    private function line(?int $price, ?int $override, int $qty): int|float|string|null
    {
        $service = new Service();
        $service->price = $price;
        $service->setRelation('pivot', (object) ['price_override' => $override, 'quantity' => $qty]);

        return $service->packageLineAmount();
    }
}
