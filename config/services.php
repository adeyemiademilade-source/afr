<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Mailgun, Postmark, AWS and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    'prembly' => [
        'base_url' => env('PREMBLY_BASE_URL', 'https://api.prembly.com'),
        'app_id' => env('PREMBLY_APP_ID'),
        'api_key' => env('PREMBLY_API_KEY'),
    ],

    'cac_vas' => [
        'base_url' => env('CAC_VAS_BASE_URL'),
        'api_key' => env('CAC_VAS_API_KEY'),
    ],
    'mono' => [
        'base_url' => env('MONO_BASE_URL', 'https://api.withmono.com'),
        'secret_key' => env('MONO_SECRET_KEY'),
    ],

    /*
    |--------------------------------------------------------------------------
    | CAC Name Search Provider
    |--------------------------------------------------------------------------
    |
    | Which API powers the business-name availability check: 'prembly' or
    | 'mono'. Bound in CacNameSearchServiceProvider — see that file for how
    | this value resolves to a concrete App\Contracts\CacNameSearchProvider.
    |
    */
    'cac_name_search' => [
        'driver' => env('CAC_NAME_SEARCH_DRIVER', 'prembly'),
    ],

    'namecheap' => [
        'api_user' => env('NAMECHEAP_API_USER'),
        'api_key' => env('NAMECHEAP_API_KEY'),
        'username' => env('NAMECHEAP_USERNAME'),
        'client_ip' => env('NAMECHEAP_CLIENT_IP'),
        'sandbox' => env('NAMECHEAP_SANDBOX', true),
    ],

    /*
    |--------------------------------------------------------------------------
    | SmartWeb (.ng domain availability)
    |--------------------------------------------------------------------------
    |
    | Namecheap doesn't sell .ng/.com.ng-family domains, so SmartWeb (a
    | Nigerian registrar/reseller) covers those. SmartWeb's own reseller
    | API (domainsResellerAPI) only exposes account-management actions
    | (register/transfer/renew/etc) — availability for .ng TLDs is
    | answered the same way SmartWeb's own WHMCS registrar module does it:
    | a raw WHOIS lookup against the NiRA registry (whois.nic.net.ng),
    | matching the "No Object Found" string WHMCS itself is configured to
    | treat as "available" for these TLDs. See SmartWebService for details.
    |
    */
    'smartweb' => [
        'whois_host' => env('SMARTWEB_WHOIS_HOST', 'whois.nic.net.ng'),
        'whois_port' => env('SMARTWEB_WHOIS_PORT', 43),
        'timeout' => env('SMARTWEB_WHOIS_TIMEOUT', 10),
        // The exact substring NiRA's WHOIS server returns for a free
        // domain — confirm against a live lookup if SmartWeb/NiRA ever
        // change their WHOIS output.
        'not_found_needle' => env('SMARTWEB_WHOIS_NOT_FOUND_NEEDLE', 'No Object Found'),
    ],

    /*
    |--------------------------------------------------------------------------
    | Domain Name Search Provider
    |--------------------------------------------------------------------------
    |
    | Which service answers domain-availability checks: 'namecheap',
    | 'smartweb', or 'both' (auto-routes each search to whichever provider
    | actually sells that TLD — SmartWeb for .ng-family domains, Namecheap
    | for everything else — querying both when more than one applies).
    | Admin-toggleable at runtime; see DomainNameSearchServiceProvider.
    |
    */
    'domain_name_search' => [
        'driver' => env('DOMAIN_NAME_SEARCH_DRIVER', 'both'),
    ],

    'paystack' => [
        'secret_key' => env('PAYSTACK_SECRET_KEY'),
        'public_key' => env('PAYSTACK_PUBLIC_KEY'),
    ],

    /*
    |--------------------------------------------------------------------------
    | Google OAuth ("Continue with Google")
    |--------------------------------------------------------------------------
    |
    | Powers GoogleAuthController via Socialite. `redirect` must match a
    | URI registered exactly (scheme, host, path) in the Google Cloud
    | Console OAuth client — http://formation.test/auth/google/callback
    | locally, the production https:// domain in prod.
    |
    */
    'google' => [
        'client_id' => env('GOOGLE_CLIENT_ID'),
        'client_secret' => env('GOOGLE_CLIENT_SECRET'),
        'redirect' => env('GOOGLE_REDIRECT_URI'),
    ],

];