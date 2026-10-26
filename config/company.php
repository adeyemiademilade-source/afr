<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Bank account for manual transfers
    |--------------------------------------------------------------------------
    |
    | Shown to clients on an unpaid order as the "pay by bank transfer"
    | option. All three values must be set — if any is missing the portal
    | hides the transfer option entirely (card payment is unaffected) rather
    | than showing a half-filled account.
    |
    */

    'bank' => [
        'name' => env('COMPANY_BANK_NAME'),
        'account_name' => env('COMPANY_BANK_ACCOUNT_NAME'),
        'account_number' => env('COMPANY_BANK_ACCOUNT_NUMBER'),
    ],

    /*
    |--------------------------------------------------------------------------
    | Invoice header details
    |--------------------------------------------------------------------------
    |
    | Printed in the top-right corner of the invoice PDF. Any line left empty
    | is simply skipped, so nothing half-filled is ever shown.
    |
    */

    'invoice' => [
        'name' => env('COMPANY_NAME', 'DAS Formation'),
        'address_lines' => array_values(array_filter(array_map('trim', explode('|', (string) env('COMPANY_ADDRESS', ''))))),
        'email' => env('COMPANY_EMAIL'),
        'website' => env('COMPANY_WEBSITE', env('APP_URL')),
    ],

    /*
    |--------------------------------------------------------------------------
    | Email branding
    |--------------------------------------------------------------------------
    |
    | Mail clients can't load files from resources/, so the header logo is a
    | public URL. By default it is /images/mail-logo.jpg on APP_URL; set
    | MAIL_LOGO_URL to point at a CDN or another absolute URL instead.
    |
    */

    'mail' => [
        'logo_url' => env('MAIL_LOGO_URL'),
    ],

];
