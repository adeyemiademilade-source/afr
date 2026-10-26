<?php

use App\Services\VasPremiumService;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;

beforeEach(function () {
    config()->set('services.cac_vas', [
        'base_url' => 'https://vas.test',
        'api_key' => 'vas-key',
        'search_path' => '/api/vas/validation/open-search/company',
        'search_type' => 'PREFIX',
        'auth_header' => 'X_API_KEY',
        'auth_scheme' => '',
        'timeout' => 5,
    ]);
});

function fakeVas($response): void
{
    Http::fake(['vas.test/api/vas/validation/open-search/company*' => $response]);
}

it('flags an exact (punctuation/case-insensitive) match as taken', function () {
    fakeVas(Http::response([
        'statusCode' => 200,
        'status' => 'OK',
        'message' => 'Company data',
        'data' => [
            ['rc_number' => '1', 'entity_name' => 'ACME & SONS LTD', 'entity_type' => 'COMPANY'],
            ['rc_number' => '2', 'entity_name' => 'ACME HOLDINGS LTD', 'entity_type' => 'COMPANY'],
        ],
        'success' => true,
    ]));

    $result = app(VasPremiumService::class)->checkName('Acme and Sons Ltd.', 'private-ltd');

    expect($result['available'])->toBeFalse()
        ->and($result['similar'])->toBe(['ACME HOLDINGS LTD']);
});

it('reports a name as available when the search returns an empty list', function () {
    fakeVas(Http::response(['statusCode' => 200, 'data' => [], 'success' => true]));

    expect(app(VasPremiumService::class)->checkName('Brand New Name', 'business-name'))
        ->toBe(['available' => true, 'similar' => []]);
});

it('lists prefix matches as similar while still reporting the name available', function () {
    fakeVas(Http::response(['data' => [['entity_name' => 'BRAND NEW NAMES LTD']]]));

    $result = app(VasPremiumService::class)->checkName('Brand New Name', 'business-name');

    expect($result['available'])->toBeTrue()
        ->and($result['similar'])->toBe(['BRAND NEW NAMES LTD']);
});

it('treats the 400 "company not found" response as available', function () {
    fakeVas(Http::response([
        'statusCode' => 400,
        'status' => 'BAD_REQUEST',
        'message' => 'invalid data',
        'error' => 'company not found',
        'success' => false,
        'errors' => ['company not found'],
    ], 400));

    expect(app(VasPremiumService::class)->checkName('Nope', 'business-name'))
        ->toBe(['available' => true, 'similar' => []]);
});

it('does not treat other 400s (e.g. invalid data) as available', function () {
    fakeVas(Http::response(['statusCode' => 400, 'error' => 'invalid request body', 'success' => false], 400));

    expect(app(VasPremiumService::class)->checkName('Nope', 'business-name'))->toBeNull();
});

it('returns null (failed lookup) on an invalid API key', function () {
    fakeVas(Http::response(['status' => 401, 'error' => 'Unauthorized'], 401));

    expect(app(VasPremiumService::class)->checkName('X', 'business-name'))->toBeNull();
});

it('returns null (failed lookup) when the VAS balance is insufficient', function () {
    fakeVas(Http::response([
        'statusCode' => 403,
        'status' => 'FORBIDDEN',
        'message' => 'forbidden access',
        'error' => 'insufficient balance to make this call.',
        'success' => false,
    ], 403));

    expect(app(VasPremiumService::class)->checkName('X', 'business-name'))->toBeNull();
});

it('returns null (failed lookup) on a server error', function () {
    fakeVas(Http::response('boom', 500));

    expect(app(VasPremiumService::class)->checkName('X', 'business-name'))->toBeNull();
});

it('never reports available for a payload shape it cannot interpret', function () {
    fakeVas(Http::response(['statusCode' => 200, 'message' => 'ok', 'success' => true]));

    expect(app(VasPremiumService::class)->checkName('Whatever', 'business-name'))->toBeNull();
});

it('returns null when a 200 response carries a failure flag', function () {
    fakeVas(Http::response(['success' => false, 'message' => 'Service unavailable']));

    expect(app(VasPremiumService::class)->checkName('Whatever', 'business-name'))->toBeNull();
});

it('skips the call entirely when the api key is missing', function () {
    config()->set('services.cac_vas.api_key', '');
    Http::fake();

    expect(app(VasPremiumService::class)->checkName('X', 'business-name'))->toBeNull();

    Http::assertNothingSent();
});

it('skips the call entirely when the base url is missing', function () {
    config()->set('services.cac_vas.base_url', null);
    Http::fake();

    expect(app(VasPremiumService::class)->checkName('X', 'business-name'))->toBeNull();

    Http::assertNothingSent();
});

it('posts company_name and a PREFIX search_type with a raw X_API_KEY header', function () {
    fakeVas(Http::response(['data' => []]));

    app(VasPremiumService::class)->checkName('Acme', 'business-name');

    Http::assertSent(fn (Request $request) => $request->method() === 'POST'
        && $request->url() === 'https://vas.test/api/vas/validation/open-search/company'
        && $request->hasHeader('X_API_KEY', 'vas-key')
        && $request['company_name'] === 'Acme'
        && $request['filter_param']['search_type'] === 'PREFIX');
});

it('uses the configured search type', function () {
    config()->set('services.cac_vas.search_type', 'contains');
    fakeVas(Http::response(['data' => []]));

    app(VasPremiumService::class)->checkName('Acme', 'business-name');

    Http::assertSent(fn (Request $request) => $request['filter_param']['search_type'] === 'CONTAINS');
});
