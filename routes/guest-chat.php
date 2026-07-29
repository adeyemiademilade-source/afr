<?php

use App\Http\Controllers\GuestChatController;
use Illuminate\Support\Facades\Route;

Route::prefix('guest-chat')->name('guest-chat.')->group(function () {
    Route::get('availability', [GuestChatController::class, 'availability'])
        ->name('availability');

    Route::post('/', [GuestChatController::class, 'store'])
        ->middleware('throttle:10,1')
        ->name('store');

    Route::get('{guestConversation}', [GuestChatController::class, 'show'])
        ->name('show');

    Route::post('{guestConversation}/messages', [GuestChatController::class, 'sendMessage'])
        ->middleware('throttle:30,1')
        ->name('messages.store');
});