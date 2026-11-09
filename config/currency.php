<?php

/*
|--------------------------------------------------------------------------
| Display currency
|--------------------------------------------------------------------------
|
| Prices are stored, quoted and CHARGED in the base currency (naira — Paystack
| is NGN). Visitors outside Nigeria see an approximate local amount instead,
| picked from their IP's country (or from the switcher). Nothing here changes
| what is billed.
|
*/

return [

    'base' => 'NGN',

    // Cookie holding a visitor's explicit choice from the switcher; it wins
    // over IP detection.
    'cookie' => 'display_currency',

    // Currencies offered in the switcher. `locale` only drives number
    // formatting in the browser (Intl.NumberFormat).
    'currencies' => [
        'NGN' => ['name' => 'Nigerian naira', 'locale' => 'en-NG'],
        'USD' => ['name' => 'US dollar', 'locale' => 'en-US'],
        'GBP' => ['name' => 'British pound', 'locale' => 'en-GB'],
        'EUR' => ['name' => 'Euro', 'locale' => 'en-IE'],
        'GHS' => ['name' => 'Ghanaian cedi', 'locale' => 'en-GH'],
        'KES' => ['name' => 'Kenyan shilling', 'locale' => 'en-KE'],
        'ZAR' => ['name' => 'South African rand', 'locale' => 'en-ZA'],
        'CAD' => ['name' => 'Canadian dollar', 'locale' => 'en-CA'],
        'AUD' => ['name' => 'Australian dollar', 'locale' => 'en-AU'],
        'AED' => ['name' => 'UAE dirham', 'locale' => 'en-AE'],
    ],

    // ISO country code -> currency. A detected country that isn't listed gets
    // `fallback`; a visitor whose country can't be detected stays on the base.
    'countries' => [
        'NG' => 'NGN',
        'US' => 'USD',
        'GB' => 'GBP',
        'GH' => 'GHS',
        'KE' => 'KES',
        'ZA' => 'ZAR',
        'CA' => 'CAD',
        'AU' => 'AUD',
        'AE' => 'AED',
        // Euro area
        'AT' => 'EUR', 'BE' => 'EUR', 'HR' => 'EUR', 'CY' => 'EUR', 'EE' => 'EUR',
        'FI' => 'EUR', 'FR' => 'EUR', 'DE' => 'EUR', 'GR' => 'EUR', 'IE' => 'EUR',
        'IT' => 'EUR', 'LV' => 'EUR', 'LT' => 'EUR', 'LU' => 'EUR', 'MT' => 'EUR',
        'NL' => 'EUR', 'PT' => 'EUR', 'SK' => 'EUR', 'SI' => 'EUR', 'ES' => 'EUR',
    ],

    'fallback' => 'USD',

    // Free, keyless feed: rates are "units of currency per 1 NGN".
    'rates_url' => env('CURRENCY_RATES_URL', 'https://open.er-api.com/v6/latest/NGN'),
    'rates_ttl_hours' => 12,
];
