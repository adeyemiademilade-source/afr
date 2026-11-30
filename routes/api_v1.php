<?php

use App\Http\Controllers\Api\V1\Auth\AuthController;
use App\Http\Controllers\Api\V1\Auth\EmailVerificationController;
use App\Http\Controllers\Api\V1\Auth\PasswordController;
use App\Http\Controllers\Api\V1\Auth\SessionController;
use App\Http\Controllers\Api\V1\MeController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Mobile app API, v1  (prefix /api/v1, route names api.v1.*)
|--------------------------------------------------------------------------
|
| For the React Native app (clients and vendors). Sanctum bearer tokens, one
| per device. Responses are JSON: { "data": ... } on success, { "message",
| "code" } on failure (validation: Laravel's 422 { message, errors }).
|
| Registered from routes/api.php. Later stages add catalogue, orders,
| payments, documents, chat and vendor jobs here.
*/

// Public: sign-in and account recovery.
Route::prefix('auth')->name('auth.')->group(function () {
    Route::post('register', [AuthController::class, 'register'])->middleware('throttle:api-v1-register')->name('register');
    Route::post('login', [AuthController::class, 'login'])->middleware('throttle:api-v1-login')->name('login');
    Route::post('two-factor-challenge', [AuthController::class, 'twoFactorChallenge'])->middleware('throttle:api-v1-2fa')->name('two-factor');
    Route::post('forgot-password', [PasswordController::class, 'forgot'])->middleware('throttle:api-v1-password')->name('password.forgot');
    Route::post('reset-password', [PasswordController::class, 'reset'])->middleware('throttle:api-v1-password')->name('password.reset');
});

// Signed in (any verification state): account and device management.
Route::middleware(['auth:sanctum', 'api.active', 'throttle:api-v1'])->group(function () {
    Route::post('auth/logout', [AuthController::class, 'logout'])->name('auth.logout');
    Route::post('auth/logout-all', [AuthController::class, 'logoutAll'])->name('auth.logout-all');
    Route::get('auth/sessions', [SessionController::class, 'index'])->name('auth.sessions.index');
    Route::delete('auth/sessions/{id}', [SessionController::class, 'destroy'])->whereNumber('id')->name('auth.sessions.destroy');

    Route::post('auth/email/resend', [EmailVerificationController::class, 'resend'])->middleware('throttle:api-v1-resend')->name('auth.email.resend');
    Route::get('auth/email/status', [EmailVerificationController::class, 'status'])->name('auth.email.status');

    Route::get('me', [MeController::class, 'show'])->name('me.show');
    Route::patch('me', [MeController::class, 'update'])->name('me.update');
    Route::put('me/password', [PasswordController::class, 'change'])->name('me.password');
});

// Features that need a verified email go in this group (routes added in
// later stages): unverified accounts get a JSON `email_unverified` error.
Route::middleware(['auth:sanctum', 'api.active', 'api.verified', 'throttle:api-v1'])->group(function () {
    //
});
