<?php

return [

    /*
    |--------------------------------------------------------------------
    | Default SMS Driver
    |--------------------------------------------------------------------
    |
    | 'log' just writes messages to the log — safe default for local/
    | testing. Set SMS_DRIVER=termii (and the credentials below) in your
    | production .env once you have a real provider account.
    |
    */

    'default' => env('SMS_DRIVER', 'log'),

    'termii' => [
        'api_key' => env('TERMII_API_KEY'),
        'sender_id' => env('TERMII_SENDER_ID', 'Alert'),
    ],

];