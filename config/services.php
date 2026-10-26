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

    /*
    |--------------------------------------------------------------------------
    | CAC VAS (name search driver: 'vas_premium')
    |--------------------------------------------------------------------------
    |
    | CAC's own Value Added Services API. Used by App\Services\VasPremiumService
    | for business-name availability via Open Search > Company Search
    | (POST /api/vas/validation/open-search/company), authenticated with an
    | `X_API_KEY` header. Base URLs: production https://vasapp.cac.gov.ng,
    | staging https://vasapp.oasisproducts.ng (each has its own API key).
    |
    | `search_type` is how the name is matched: PREFIX, CONTAINS or SUFFIX.
    | Calls are billed against your VAS balance (an empty balance returns a
    | 403, which the driver records as a failed search).
    |
    */
    'cac_vas' => [
        'base_url' => env('CAC_VAS_BASE_URL'),
        'api_key' => env('CAC_VAS_API_KEY'),
        'search_path' => env('CAC_VAS_SEARCH_PATH', '/api/vas/validation/open-search/company'),
        'search_type' => env('CAC_VAS_SEARCH_TYPE', 'PREFIX'),
        'auth_header' => env('CAC_VAS_AUTH_HEADER', 'X_API_KEY'),
        'auth_scheme' => env('CAC_VAS_AUTH_SCHEME', ''),
        'timeout' => (int) env('CAC_VAS_TIMEOUT', 15),
    ],
    'mono' => [
        'base_url' => env('MONO_BASE_URL', 'https://api.withmono.com'),
        'secret_key' => env('MONO_SECRET_KEY'),
    ],

    /*
    |--------------------------------------------------------------------------
    | Interswitch (CAC API, via the API Marketplace)
    |--------------------------------------------------------------------------
    |
    | Interswitch's CAC API sits behind their API Marketplace and is
    | secured the same way as the rest of their platform: OAuth2
    | client_credentials against Passport, then a Bearer-authenticated
    | call to the marketplace API host. `passport_base_url` and `base_url`
    | are split (rather than derived from one another) because Passport
    | and the API host are separate domains even within the same
    | environment — see InterswitchService for how they're used.
    |
    | `cac_search_path` is broken out into its own env var rather than
    | hardcoded because the exact path shown on the Marketplace dashboard
    | for a given subscription/plan can differ from account to account —
    | confirm it against your own Marketplace subscription and override
    | here if it doesn't match the default.
    |
    */
    'interswitch' => [
        'passport_base_url' => env('INTERSWITCH_PASSPORT_BASE_URL', 'https://passport.interswitchng.com'),
        'base_url' => env('INTERSWITCH_BASE_URL', 'https://api.interswitchng.com'),
        'client_id' => env('INTERSWITCH_CLIENT_ID'),
        'client_secret' => env('INTERSWITCH_CLIENT_SECRET'),
        'cac_search_path' => env('INTERSWITCH_CAC_SEARCH_PATH', '/api/v1/cacs/companysearch'),
    ],

    /*
    |--------------------------------------------------------------------------
    | CAC Name Search Provider
    |--------------------------------------------------------------------------
    |
    | Which API powers the business-name availability check: 'prembly',
    | 'mono', 'interswitch' or 'vas_premium'. Bound in CacNameSearchServiceProvider — see
    | that file for how this value resolves to a concrete
    | App\Contracts\CacNameSearchProvider.
    |
    */
    'cac_name_search' => [
        'driver' => env('CAC_NAME_SEARCH_DRIVER', 'prembly'),

        // Free searches per visitor on the public name-search widgets
        // before they're asked to buy a package that includes name
        // registration (see App\Support\NameSearchQuota).
        'free_limit' => (int) env('CAC_FREE_SEARCH_LIMIT', 2),

        // Ceiling on the order wizard's own name searches per visitor per
        // 24h. Those are exempt from the free limit (the guest is buying),
        // so this only stops the wizard being used as a free search tool.
        'checkout_daily_limit' => (int) env('CAC_CHECKOUT_DAILY_LIMIT', 15),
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
        'not_found_needle' => env('SMARTWEB_WHOIS_NOT_FOUND_NEEDLE', 'No Object Found'),
        'whois_api_url' => env('SMARTWEB_WHOIS_API_URL', 'https://www.whoisxmlapi.com/whoisserver/WhoisService'),
        'whois_api_key' => env('SMARTWEB_WHOIS_API_KEY'),
        'whois_api_timeout' => env('SMARTWEB_WHOIS_API_TIMEOUT', 8),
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
        // Fallback only for the very first firstOrCreate() (see
        // DomainNameSearchSetting::current()) — after that, the row in
        // the database is the source of truth and this is never read
        // again. Update the rate from the admin domain-name-searches
        // page, not this env value.
        'usd_to_ngn_rate' => env('DOMAIN_NAME_SEARCH_USD_TO_NGN_RATE', 1500),
        // How long a successful availability result is cached, per
        // domain, before the next check hits the provider again. Only
        // successful results are cached — a failed/timed-out lookup is
        // never cached, so it's always retried on the next request. Set
        // to 0 to disable caching entirely.
        'cache_ttl' => env('DOMAIN_NAME_SEARCH_CACHE_TTL', 60),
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