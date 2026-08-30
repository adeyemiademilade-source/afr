<?php

use App\Providers\AppServiceProvider;
use App\Providers\FortifyServiceProvider;
use App\Providers\CacNameSearchServiceProvider;
use App\Providers\DomainNameSearchServiceProvider;
use Tighten\Ziggy\ZiggyServiceProvider;
use App\Providers\NotificationObserversServiceProvider;
use App\Providers\SmsServiceProvider;

return [
    AppServiceProvider::class,
    SmsServiceProvider::class,
    NotificationObserversServiceProvider::class,
    FortifyServiceProvider::class,
    CacNameSearchServiceProvider::class,
    DomainNameSearchServiceProvider::class,
    ZiggyServiceProvider::class,
];


