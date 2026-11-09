<?php

use App\Services\InterswitchService;
use Illuminate\Support\Facades\Cache;
use Illuminate\Http\Client\Factory as HttpFactory;
use Illuminate\Support\Facades\Http;

beforeEach(function () {
    Cache::flush();

    config()->set('services.interswitch', [
        'environment' => 'sandbox',
        'passport_base_url' => null,
        'base_url' => null,
        'client_id' => 'IKIA-test',
        'client_secret' => 'secret',
        'cac_search_path' => '/api/v1/cac/search',
        'cac_search_method' => 'GET',
        'cac_search_param' => 'companyName',
    ]);
});

function fakeToken(array $search): void
{
    // Fresh client each time: a second Http::fake() in the same test
    // would otherwise lose to the first one's stubs.
    Http::swap(new HttpFactory());
    Http::fake([
        'sandbox.interswitchng.com/passport/oauth/token' => Http::response(['access_token' => 'tok', 'expires_in' => 43199]),
        'sandbox.interswitchng.com/api/v1/cac/search*' => $search['response'],
    ]);
}

it('flags an exact (punctuation/case-insensitive) match as taken', function () {
    fakeToken(['response' => Http::response(['data' => [
        ['companyName' => 'ACME & SONS LTD'],
        ['companyName' => 'ACME HOLDINGS LTD'],
    ]])]);

    $result = app(InterswitchService::class)->checkName('Acme and Sons Ltd.', 'private-ltd');

    expect($result['available'])->toBeFalse()
        ->and($result['similar'])->toBe(['ACME HOLDINGS LTD']);
});

it('reports available only for a genuine empty result list', function () {
    fakeToken(['response' => Http::response(['data' => []])]);

    expect(app(InterswitchService::class)->checkName('Brand New Name', 'business-name'))
        ->toBe(['available' => true, 'similar' => []]);
});

it('never reports available for an unrecognised payload shape', function () {
    fakeToken(['response' => Http::response(['something' => 'else'])]);

    expect(app(InterswitchService::class)->checkName('Whatever', 'business-name'))->toBeNull();
});

it('treats an explicit not-found 404 as available but a bare 404 as a failure', function () {
    fakeToken(['response' => Http::response(['message' => 'No record found'], 404)]);
    expect(app(InterswitchService::class)->checkName('Nope', 'business-name')['available'])->toBeTrue();

    Cache::flush();
    fakeToken(['response' => Http::response('', 404)]);
    expect(app(InterswitchService::class)->checkName('Nope', 'business-name'))->toBeNull();
});

it('refreshes the token once on a 401 and retries', function () {
    Cache::put('interswitch:passport-token:sandbox:'.md5('IKIA-test'), 'stale', 600);

    Http::fake([
        'sandbox.interswitchng.com/passport/oauth/token' => Http::response(['access_token' => 'fresh', 'expires_in' => 43199]),
        'sandbox.interswitchng.com/api/v1/cac/search*' => Http::sequence()
            ->push('', 401)
            ->push(['data' => []]),
    ]);

    expect(app(InterswitchService::class)->checkName('Fresh Name', 'business-name')['available'])->toBeTrue();
});

it('caches the token for its own expires_in, not a fixed lifetime', function () {
    fakeToken(['response' => Http::response(['data' => []])]);

    app(InterswitchService::class)->checkName('One', 'business-name');
    app(InterswitchService::class)->checkName('Two', 'business-name');

    Http::assertSentCount(3); // 1 token request + 2 searches
});

it('uses the production hosts when INTERSWITCH_ENV=production', function () {
    config()->set('services.interswitch.environment', 'production');

    Http::fake([
        'passport.interswitchng.com/passport/oauth/token' => Http::response(['access_token' => 'tok', 'expires_in' => 43199]),
        'api-marketplace-routing.interswitchng.com/marketplace-routing/api/v1/cac/search*' => Http::response(['data' => []]),
    ]);

    expect(app(InterswitchService::class)->checkName('Prod Name', 'business-name')['available'])->toBeTrue();
});

it('fails cleanly when credentials are missing', function () {
    config()->set('services.interswitch.client_id', '');
    Http::fake();

    expect(app(InterswitchService::class)->checkName('X', 'business-name'))->toBeNull();
    Http::assertNothingSent();
});
