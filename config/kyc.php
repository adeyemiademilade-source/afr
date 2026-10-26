<?php

/*
|--------------------------------------------------------------------------
| Internal KYC verification (BVN / NIN / TIN)
|--------------------------------------------------------------------------
|
| Powers /admin/kyc-verifications (App\Http\Controllers\Admin\
| KycVerificationController) for admin, staff and advisors.
|
| BVN and NIN are looked up through Interswitch's API Marketplace
| (App\Services\InterswitchIdentityService). TIN has no free public API,
| so it uses the free JTB TIN portal: staff run the check there and record
| the outcome on the page.
|
| Every path / body-field below is an env var because the exact values
| differ per Marketplace subscription — confirm each against the
| "Endpoint" tab of that API on developer.interswitchgroup.com and
| override here if it doesn't match. The BVN default is the one shown in
| Interswitch's own getting-started guide; the NIN one is an educated
| guess and MUST be checked before go-live.
|
*/
return [
    'interswitch' => [
        // sandbox | production. Falls back to the CAC integration's setting.
        'environment' => env('INTERSWITCH_KYC_ENVIRONMENT', env('INTERSWITCH_ENVIRONMENT', 'sandbox')),

        // Each Marketplace project has its own keys and API subscriptions.
        // Leave the KYC ones blank to reuse the CAC project's keys.
        'client_id' => env('INTERSWITCH_KYC_CLIENT_ID', env('INTERSWITCH_CLIENT_ID')),
        'client_secret' => env('INTERSWITCH_KYC_CLIENT_SECRET', env('INTERSWITCH_CLIENT_SECRET')),

        // Blank = the standard host for the environment (sandbox host, or
        // Passport + the Marketplace routing gateway in production).
        // Falls back to the CAC integration's INTERSWITCH_* host settings so a
        // single gateway URL in .env applies to both.
        'passport_base_url' => env('INTERSWITCH_KYC_PASSPORT_BASE_URL', env('INTERSWITCH_PASSPORT_BASE_URL')),
        'base_url' => env('INTERSWITCH_KYC_BASE_URL', env('INTERSWITCH_BASE_URL')),

        // passport    = OAuth client_credentials against Passport (default)
        // marketplace = POST {clientId, clientSecret} as JSON to the gateway's
        //               own auth endpoint, e.g. /marketplace-routing/api/v1/authentication/client
        'auth_mode' => env('INTERSWITCH_KYC_AUTH_MODE', 'passport'),
        'auth_path' => env('INTERSWITCH_KYC_AUTH_PATH', '/api/v1/authentication/client'),

        'bvn' => [
            'path' => env('INTERSWITCH_BVN_PATH', '/api/v1/identity/bvn'),
            'method' => env('INTERSWITCH_BVN_METHOD', 'POST'),
            'param' => env('INTERSWITCH_BVN_PARAM', 'bvn'),
        ],
        'nin' => [
            'path' => env('INTERSWITCH_NIN_PATH', '/api/v1/verify/identity/nin/verify'),
            'method' => env('INTERSWITCH_NIN_METHOD', 'POST'),
            'param' => env('INTERSWITCH_NIN_PARAM', 'id'),
        ],
    ],

    // The price of one successful BVN / NIN call is NOT configured here: it is
    // set in Admin → CAC name searches → Settings (cac_name_search_settings.kyc_call_prices).

    // Outcomes the provider charges for. "Successful" = a record came back;
    // add 'not_found' here if Interswitch also bills for no-match replies.
    'billable_statuses' => array_filter(array_map('trim', explode(',', (string) env('KYC_BILLABLE_STATUSES', 'verified')))),

    // The wallet BVN / NIN calls draw from is chosen in Admin → CAC name
    // searches → Settings (cac_name_search_settings.kyc_wallet_provider).

    'tin' => [
        // Free official check. Confirm this is the current address of the
        // JTB TIN verification page before relying on it.
        'portal_url' => env('KYC_TIN_PORTAL_URL', 'https://tin.jtb.gov.ng/'),
    ],

    // A successful BVN/NIN/TIN lookup for the same number is reused for this
    // many hours instead of paying for a second API call. 0 disables reuse.
    'reuse_hours' => (int) env('KYC_REUSE_HOURS', 24),

    // Lookups per user per minute (each one can cost money).
    'throttle_per_minute' => (int) env('KYC_THROTTLE_PER_MINUTE', 20),
];
