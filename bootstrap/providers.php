<?php

use App\Providers\AppServiceProvider;
use App\Providers\FortifyServiceProvider;
use App\Providers\CacNameSearchServiceProvider;
use Tighten\Ziggy\ZiggyServiceProvider;
use App\Providers\NotificationObserversServiceProvider;
use App\Providers\SmsServiceProvider;

return [
    AppServiceProvider::class,
    SmsServiceProvider::class,
    NotificationObserversServiceProvider::class,
    FortifyServiceProvider::class,
    CacNameSearchServiceProvider::class,
    ZiggyServiceProvider::class,
];


