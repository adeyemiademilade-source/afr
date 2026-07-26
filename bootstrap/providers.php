<?php

use App\Providers\AppServiceProvider;
use App\Providers\FortifyServiceProvider;
use App\Providers\CacNameSearchServiceProvider;
use Tighten\Ziggy\ZiggyServiceProvider;

return [
    AppServiceProvider::class,
    FortifyServiceProvider::class,
    CacNameSearchServiceProvider::class,
    ZiggyServiceProvider::class,
];


