<?php

use App\Http\Controllers\Client\VirtualAddressOrderController;
use App\Http\Controllers\Client\EngagementController as BusinessRegistrationController;
use App\Http\Controllers\Client\BrandingOrderController;
use App\Http\Controllers\Client\DigitalMarketingOrderController;
use App\Http\Controllers\Client\PaymentController;
use App\Http\Controllers\Client\PaystackPaymentController;
use App\Http\Controllers\Client\InvoiceController;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::middleware(['auth', 'verified', 'role:client'])
    ->prefix('portal')
    ->name('portal.')
    ->group(function () {

        Route::get('/', fn () => Inertia::render('client/dashboard'))
            ->name('dashboard');

        Route::resource('virtual-address', VirtualAddressOrderController::class)
            ->parameters(['virtual-address' => 'virtualAddressOrder'])
            ->only(['index', 'show', 'store']);

        Route::patch('virtual-address/{virtualAddressOrder}/request-renewal', [VirtualAddressOrderController::class, 'requestRenewal'])
            ->name('virtual-address.request-renewal');

        Route::resource('business-registration', BusinessRegistrationController::class)
            ->parameters(['business-registration' => 'engagement'])
            ->only(['index', 'show', 'store']);

        Route::resource('branding-orders', BrandingOrderController::class)
            ->parameters(['branding-orders' => 'brandingOrder'])
            ->only(['index', 'show', 'store']);

        Route::resource('digital-marketing', DigitalMarketingOrderController::class)
            ->parameters(['digital-marketing' => 'digitalMarketingOrder'])
            ->only(['index', 'show', 'store']);

        Route::post('payments/{type}/{id}', [PaymentController::class, 'store'])
            ->name('payments.store');

        Route::post('payments/{type}/{id}/paystack', [PaystackPaymentController::class, 'initialize'])
            ->name('payments.paystack.initialize');

        Route::get('payments/paystack/callback', [PaystackPaymentController::class, 'callback'])
            ->name('payments.paystack.callback');
       

        Route::get('payments/{payment}/invoice', [InvoiceController::class, 'download'])
            ->name('payments.invoice.download');

    });