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

    'paystack' => [
        'secret_key' => env('PAYSTACK_SECRET_KEY'),
        'public_key' => env('PAYSTACK_PUBLIC_KEY'),
    ],

];