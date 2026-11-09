<?php

use App\Services\InterswitchIdentityService;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Http\Client\Factory as HttpFactory;
use Illuminate\Support\Facades\Http;

beforeEach(function () {
    Cache::flush();

    config()->set('kyc.interswitch', [
        'environment' => 'sandbox',
        'client_id' => 'IKIA-test',
        'client_secret' => 'secret',
        'passport_base_url' => null,
        'base_url' => null,
        'bvn' => ['path' => '/api/v1/identity/bvn', 'method' => 'POST', 'param' => 'bvn'],
        'nin' => ['path' => '/api/v1/identity/nin', 'method' => 'POST', 'param' => 'nin'],
    ]);
});

function fakeIdentity(mixed $bvnResponse): void
{
    // Fresh client each time: a second Http::fake() in the same test
    // would otherwise lose to the first one's stubs.
    Http::swap(new HttpFactory());
    Http::fake([
        'sandbox.interswitchng.com/passport/oauth/token' => Http::response(['access_token' => 'tok', 'expires_in' => 43199]),
        'sandbox.interswitchng.com/api/v1/identity/*' => $bvnResponse,
    ]);
}

it('returns normalised details for a verified BVN and drops images', function () {
    fakeIdentity(Http::response(['data' => [
        'firstName' => 'Ada',
        'lastName' => 'Obi',
        'middleName' => 'Chinwe',
        'dateOfBirth' => '23-Apr-1990',
        'phoneNumber' => '08012345678',
        'gender' => 'Female',
        'image' => 'BASE64DATA',
    ]]));

    $result = app(InterswitchIdentityService::class)->lookup('bvn', '22222222226');

    expect($result['outcome'])->toBe('verified')
        ->and($result['details'])->toBe([
            'first_name' => 'Ada',
            'last_name' => 'Obi',
            'middle_name' => 'Chinwe',
            'date_of_birth' => '1990-04-23',
            'gender' => 'Female',
            'phone' => '*******5678',
        ]);
});

it('posts the number under the configured field with a bearer token', function () {
    fakeIdentity(Http::response(['data' => ['firstName' => 'Ada', 'lastName' => 'Obi']]));

    app(InterswitchIdentityService::class)->lookup('bvn', '22222222226');

    Http::assertSent(fn (Request $r) => str_ends_with($r->url(), '/api/v1/identity/bvn')
        && $r->method() === 'POST'
        && $r['bvn'] === '22222222226'
        && $r->hasHeader('Authorization', 'Bearer tok'));
});

it('uses the NIN path and field for NIN lookups', function () {
    fakeIdentity(Http::response(['data' => ['firstName' => 'Ada', 'lastName' => 'Obi']]));

    app(InterswitchIdentityService::class)->lookup('nin', '11111111111');

    Http::assertSent(fn (Request $r) => str_ends_with($r->url(), '/api/v1/identity/nin') && $r['nin'] === '11111111111');
});

it('treats an explicit not-found reply as not_found but a bare 404 as a failure', function () {
    fakeIdentity(Http::response(['message' => 'No record found for the BVN supplied'], 404));
    expect(app(InterswitchIdentityService::class)->lookup('bvn', '22222222226')['outcome'])->toBe('not_found');

    Cache::flush();
    fakeIdentity(Http::response('', 404));
    expect(app(InterswitchIdentityService::class)->lookup('bvn', '22222222226')['outcome'])->toBe('failed');
});

it('treats a 200 carrying a failure flag as not_found only when it says so in words', function () {
    fakeIdentity(Http::response(['success' => false, 'message' => 'BVN does not exist']));
    expect(app(InterswitchIdentityService::class)->lookup('bvn', '22222222226')['outcome'])->toBe('not_found');

    Cache::flush();
    fakeIdentity(Http::response(['success' => false, 'message' => 'Insufficient wallet balance']));
    $result = app(InterswitchIdentityService::class)->lookup('bvn', '22222222226');

    expect($result['outcome'])->toBe('failed')->and($result['message'])->toBe('Insufficient wallet balance');
});

it('never reports verified for an unrecognised payload shape', function () {
    fakeIdentity(Http::response(['something' => 'else']));

    expect(app(InterswitchIdentityService::class)->lookup('bvn', '22222222226')['outcome'])->toBe('failed');
});

it('accepts a bare valid flag from boolean-match style endpoints', function () {
    fakeIdentity(Http::response(['data' => ['valid' => true]]));
    $result = app(InterswitchIdentityService::class)->lookup('bvn', '22222222226');

    expect($result['outcome'])->toBe('verified')->and($result['details'])->toBe([]);
});

it('fails without calling out when credentials are missing', function () {
    config()->set('kyc.interswitch.client_id', '');
    Http::fake();

    $result = app(InterswitchIdentityService::class)->lookup('bvn', '22222222226');

    expect($result['outcome'])->toBe('failed');
    Http::assertNothingSent();
});

it('fails when Passport refuses the credentials', function () {
    Http::fake(['sandbox.interswitchng.com/passport/oauth/token' => Http::response(['error' => 'invalid_client'], 401)]);

    expect(app(InterswitchIdentityService::class)->lookup('bvn', '22222222226')['outcome'])->toBe('failed');
});

it('refreshes a revoked cached token once and retries', function () {
    Http::fake([
        'sandbox.interswitchng.com/passport/oauth/token' => Http::response(['access_token' => 'fresh', 'expires_in' => 43199]),
        'sandbox.interswitchng.com/api/v1/identity/*' => Http::sequence()
            ->push(['message' => 'token expired'], 401)
            ->push(['data' => ['firstName' => 'Ada', 'lastName' => 'Obi']]),
    ]);

    expect(app(InterswitchIdentityService::class)->lookup('bvn', '22222222226')['outcome'])->toBe('verified');
});
