<?php

use App\Services\ExchangeRates;
use App\Services\IpLocationService;
use App\Support\DisplayCurrency;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Inertia\Testing\AssertableInertia as Assert;

function fakeRates(): void
{
    Http::fake([
        'open.er-api.com/*' => Http::response([
            'result' => 'success',
            'rates' => ['NGN' => 1, 'USD' => 0.00067, 'GBP' => 0.00051, 'EUR' => 0.00058],
        ]),
    ]);
}

test('a visitor whose country is unknown is shown naira', function () {
    Http::fake();

    $this->get(route('home'))->assertInertia(fn (Assert $page) => $page
        ->where('currency.code', 'NGN')
        ->where('currency.rate', 1)
        ->where('currency.base', 'NGN')
        ->where('currency.chosen', false));

    Http::assertNothingSent();
});

test('the visitor country picks the display currency', function () {
    fakeRates();

    $this->withHeader('CF-IPCountry', 'GB')->get(route('home'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('currency.code', 'GBP')
            ->where('currency.rate', 0.00051));

    $this->withHeader('CF-IPCountry', 'DE')->get(route('home'))
        ->assertInertia(fn (Assert $page) => $page->where('currency.code', 'EUR'));

    // Nigerians stay on naira, and no rate feed is needed for that.
    $this->withHeader('CF-IPCountry', 'NG')->get(route('home'))
        ->assertInertia(fn (Assert $page) => $page->where('currency.code', 'NGN'));
});

test('a country with no currency of its own gets the fallback, an unknown one stays on naira', function () {
    fakeRates();

    $this->withHeader('CF-IPCountry', 'JP')->get(route('home'))
        ->assertInertia(fn (Assert $page) => $page->where('currency.code', 'USD'));

    $this->withHeader('CF-IPCountry', 'XX')->get(route('home'))
        ->assertInertia(fn (Assert $page) => $page->where('currency.code', 'NGN'));
});

test('without a usable exchange rate the real naira price is shown', function () {
    Http::fake(['open.er-api.com/*' => Http::response('down', 500)]);

    $this->withHeader('CF-IPCountry', 'GB')->get(route('home'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('currency.code', 'NGN')
            ->where('currency.rate', 1));
});

test('the switcher stores a choice that beats the detected country', function () {
    fakeRates();

    $this->post(route('currency.update'), ['currency' => 'USD'])
        ->assertRedirect()
        ->assertCookie(config('currency.cookie'), 'USD');

    $this->withCookie(config('currency.cookie'), 'USD')
        ->withHeader('CF-IPCountry', 'GB')
        ->get(route('home'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('currency.code', 'USD')
            ->where('currency.chosen', true));
});

test('the switcher only accepts offered currencies', function () {
    $this->post(route('currency.update'), ['currency' => 'XYZ'])
        ->assertSessionHasErrors('currency');

    $this->post(route('currency.update'), [])
        ->assertSessionHasErrors('currency');
});

test('admin screens always stay in naira', function () {
    fakeRates();

    $request = Request::create('/admin/clients', 'GET', [], [], [], ['HTTP_CF_IPCOUNTRY' => 'GB']);

    expect(app(DisplayCurrency::class)->payload($request)['code'])->toBe('NGN');
});

test('the shared prop lists every offered currency', function () {
    Http::fake();

    $this->get(route('home'))->assertInertia(fn (Assert $page) => $page
        ->has('currency.options', count(config('currency.currencies'))));
});

test('exchange rates are fetched once and then served from cache', function () {
    fakeRates();

    $rates = app(ExchangeRates::class);

    expect($rates->rate('GBP'))->toBe(0.00051)
        ->and($rates->rate('gbp'))->toBe(0.00051)
        ->and($rates->rate('JPY'))->toBeNull();

    Http::assertSentCount(1);
});

test('ip country lookups are cached and skip private addresses', function () {
    Http::fake(['ipwho.is/*' => Http::response(['success' => true, 'country_code' => 'GB'])]);

    $geo = app(IpLocationService::class);

    expect($geo->countryCode('127.0.0.1'))->toBeNull()
        ->and($geo->countryCode('8.8.4.4'))->toBe('GB')
        ->and($geo->countryCode('8.8.4.4'))->toBe('GB');

    Http::assertSentCount(1);
});

test('a failed ip country lookup is not retried on every page view', function () {
    Http::fake(['ipwho.is/*' => Http::response('nope', 500)]);

    $geo = app(IpLocationService::class);

    expect($geo->countryCode('8.8.8.8'))->toBeNull()
        ->and($geo->countryCode('8.8.8.8'))->toBeNull();

    Http::assertSentCount(1);
});
