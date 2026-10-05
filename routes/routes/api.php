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