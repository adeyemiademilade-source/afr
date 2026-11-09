<?php

use App\Models\PaymentChargeSetting;
use App\Models\User;
use App\Support\PaymentCharges;
use Inertia\Testing\AssertableInertia as Assert;

/** Paystack's published Nigeria local-card fee: 1.5% + ₦100 (₦100 waived under ₦2,500), capped at ₦2,000. */
function paystackFee(float $total): float
{
    return min(2000, 0.015 * $total + ($total >= 2500 ? 100 : 0));
}

function chargeSettings(array $attributes): void
{
    PaymentChargeSetting::current()->update($attributes);
}

test('by default nothing is added to the price', function () {
    $card = PaymentCharges::forCard(50000);

    expect($card['total'])->toBe(50000.0)
        ->and($card['vat'])->toBe(0.0)
        ->and($card['fee'])->toBe(0.0)
        ->and($card['fee_passed'])->toBeFalse();
});

test('vat is the set percentage on top of the price, for card and transfer alike', function () {
    chargeSettings(['vat_enabled' => true, 'vat_rate' => 7.5]);

    foreach ([PaymentCharges::forCard(10000), PaymentCharges::forTransfer(10000)] as $charges) {
        expect($charges['vat'])->toBe(750.0)
            ->and($charges['vat_rate'])->toBe(7.5)
            ->and($charges['total'])->toBe(10750.0);
    }
});

test('a vat rate that is switched off adds nothing even if a rate is stored', function () {
    chargeSettings(['vat_enabled' => false, 'vat_rate' => 7.5]);

    expect(PaymentCharges::forCard(10000)['vat'])->toBe(0.0);
});

test('the card fee is passed on following paystacks policy, and only on card', function () {
    chargeSettings(['pass_gateway_fee' => true]);

    // Small payment: the flat ₦100 is waived, so only the 1.5% is grossed up.
    expect(PaymentCharges::forCard(2000)['total'])->toBe(2030.46);

    // Normal payment: 1.5% + ₦100, grossed up.
    $card = PaymentCharges::forCard(10000);
    expect($card['total'])->toBe(10253.81)
        ->and($card['fee'])->toBe(253.81)
        ->and($card['fee_passed'])->toBeTrue();

    // Large payment: Paystack caps its fee at ₦2,000.
    expect(PaymentCharges::forCard(1000000)['total'])->toBe(1002000.0);

    // A bank transfer carries no gateway fee.
    expect(PaymentCharges::forTransfer(10000)['total'])->toBe(10000.0);
});

test('after paystack takes its fee the business still receives the full price plus vat', function () {
    chargeSettings(['pass_gateway_fee' => true, 'vat_enabled' => true, 'vat_rate' => 7.5]);

    foreach ([100, 1000, 2300, 2400, 2475, 2500, 5000, 20000, 99999, 120000, 123000, 500000, 2500000] as $price) {
        $charges = PaymentCharges::forCard($price);
        $net = $charges['subtotal'] + $charges['vat'];
        $received = $charges['total'] - paystackFee($charges['total']);

        expect(abs($received - $net))->toBeLessThan(0.02, "price {$price}: received {$received}, wanted {$net}");
    }
});

test('the flat fee, waiver and cap can be changed to follow a new policy', function () {
    // 2% flat-free, no waiver, no cap.
    chargeSettings([
        'pass_gateway_fee' => true, 'fee_percent' => 2, 'fee_flat' => 0,
        'fee_flat_waived_below' => null, 'fee_cap' => null,
    ]);

    expect(PaymentCharges::forCard(9800)['total'])->toBe(10000.0)
        ->and(PaymentCharges::forCard(980000)['total'])->toBe(1000000.0);
});

test('only an admin can change the charges, and the values are validated', function () {
    $payload = [
        'vat_enabled' => true, 'vat_rate' => 7.5, 'vat_label' => 'VAT',
        'pass_gateway_fee' => true, 'fee_percent' => 1.5, 'fee_flat' => 100,
        'fee_flat_waived_below' => 2500, 'fee_cap' => 2000,
    ];

    $this->actingAs(User::factory()->create(['role' => 'staff']))
        ->patch(route('admin.payments.update-charges'), $payload)
        ->assertForbidden();

    expect(PaymentChargeSetting::current()->vat_enabled)->toBeFalse();

    $admin = User::factory()->create(['role' => 'admin']);

    $this->actingAs($admin)->patch(route('admin.payments.update-charges'), [...$payload, 'vat_rate' => 120])
        ->assertSessionHasErrors('vat_rate');

    $this->actingAs($admin)->patch(route('admin.payments.update-charges'), [...$payload, 'fee_percent' => -1])
        ->assertSessionHasErrors('fee_percent');

    $this->actingAs($admin)->patch(route('admin.payments.update-charges'), $payload)
        ->assertSessionHasNoErrors();

    $saved = PaymentChargeSetting::current()->fresh();
    expect($saved->vat_enabled)->toBeTrue()
        ->and((float) $saved->vat_rate)->toBe(7.5)
        ->and($saved->pass_gateway_fee)->toBeTrue()
        ->and(PaymentCharges::forCard(10000)['vat'])->toBe(750.0);
});

test('a blank cap means no cap and a blank waiver means the flat fee always applies', function () {
    $this->actingAs(User::factory()->create(['role' => 'admin']))
        ->patch(route('admin.payments.update-charges'), [
            'vat_enabled' => false, 'vat_rate' => 7.5, 'vat_label' => '',
            'pass_gateway_fee' => true, 'fee_percent' => 1.5, 'fee_flat' => 100,
            'fee_flat_waived_below' => '', 'fee_cap' => '',
        ])->assertSessionHasNoErrors();

    $saved = PaymentChargeSetting::current()->fresh();

    expect($saved->fee_cap)->toBeNull()
        ->and($saved->fee_flat_waived_below)->toBeNull()
        ->and($saved->vat_label)->toBe('VAT');
});

test('the payments page carries the settings and worked examples', function () {
    $this->actingAs(User::factory()->create(['role' => 'admin']))
        ->get(route('admin.payments.index'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('chargeSettings.vat_enabled', false)
            ->has('chargeSettings.examples', 4)
            ->has('stats.vat_collected')
            ->has('stats.fees_collected'));
});

test('the storefront is told the vat rate and whether the card fee is passed on', function () {
    chargeSettings(['vat_enabled' => true, 'vat_rate' => 7.5, 'pass_gateway_fee' => true]);

    $this->get(route('home'))->assertInertia(fn (Assert $page) => $page
        ->where('chargePolicy.vat_rate', 7.5)
        ->where('chargePolicy.pass_gateway_fee', true));
});

test('the cart summary endpoint returns vat, fee and total for a subtotal', function () {
    chargeSettings(['vat_enabled' => true, 'vat_rate' => 7.5, 'pass_gateway_fee' => true]);

    $this->getJson(route('cart.session.charges', ['subtotal' => 10000]))
        ->assertOk()
        ->assertJsonPath('card.vat', 750)
        ->assertJsonPath('card.fee_passed', true)
        ->assertJsonPath('transfer.total', 10750)
        ->assertJson(fn ($json) => $json->where('card.total', fn ($t) => $t > 10750)->etc());

    $this->getJson(route('cart.session.charges', ['subtotal' => 'abc']))->assertStatus(422);
});
