<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Api\CacNameSearchController;

Route::get('/user', function (Request $request) {
    return $request->user();
})->middleware('auth:sanctum');

Route::get('/cac/name-search', [CacNameSearchController::class, 'show'])
    ->name('cac.name-search');

Route::get('/cac/verify-company', [CacNameSearchController::class, 'verify'])
    ->name('cac.verify-company');

// Mobile app API (React Native: clients and vendors). Token-authenticated
// with Sanctum; see routes/api_v1.php.
Route::prefix('v1')->name('api.v1.')->group(base_path('routes/api_v1.php'));
