<?php

use App\Http\Controllers\Client\VirtualAddressOrderController;
use App\Http\Controllers\Client\EngagementController as BusinessRegistrationController;
use App\Http\Controllers\Client\BrandingOrderController;
use App\Http\Controllers\Client\DigitalMarketingOrderController;
use App\Http\Controllers\Client\PaymentController;
use App\Http\Controllers\Client\PaystackPaymentController;
use App\Http\Controllers\Client\InvoiceController;
use App\Http\Controllers\Client\ServiceOrderController;
use App\Http\Controllers\Client\OrderWizardController;
use App\Http\Controllers\Client\DocumentController;
use App\Http\Controllers\Client\AdvisorController;
use App\Http\Controllers\Client\MessageController;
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

        Route::get('payments/{payment}/invoice/preview', [InvoiceController::class, 'preview'])
            ->name('payments.invoice.preview');

        // Single guided entry point for both business-registration
        // packages and a-la-carte services. Submission still goes
        // through the existing business-registration/services store
        // routes below — this only renders the step-by-step UI.
        Route::get('orders/new', [OrderWizardController::class, 'create'])
            ->name('orders.new');

        // Documents — a client uploads supporting docs against their own
        // engagement (business-registration order). Deliberately no
        // index/update here: clients see their docs inline on the
        // engagement's own Show page, and can only replace a rejected/
        // missing doc by re-posting store(), not edit an existing row.
        Route::post('documents', [DocumentController::class, 'store'])
            ->name('documents.store');
        Route::get('documents/{document}/preview', [DocumentController::class, 'preview'])
            ->name('documents.preview');
        Route::delete('documents/{document}', [DocumentController::class, 'destroy'])
            ->name('documents.destroy');

        Route::get('services', [ServiceOrderController::class, 'browse'])
            ->name('services.browse');
        Route::post('services', [ServiceOrderController::class, 'store'])
            ->name('services.store');
        Route::get('services/orders', [ServiceOrderController::class, 'index'])
            ->name('services.index');
        Route::get('services/orders/{serviceOrder}', [ServiceOrderController::class, 'show'])
            ->name('services.show');

        Route::get('advisor', [AdvisorController::class, 'show'])
            ->name('advisor.show');
        Route::post('advisor/messages', [MessageController::class, 'store'])
            ->name('advisor.messages.store');

    });