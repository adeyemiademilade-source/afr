<?php

use App\Http\Controllers\Client\DashboardController;
use App\Http\Controllers\Client\CartController;
use App\Http\Controllers\Client\EngagementController as BusinessRegistrationController;
use App\Http\Controllers\Client\PaymentController;
use App\Http\Controllers\Client\QuoteInvoiceController;
use App\Http\Controllers\Client\PaystackPaymentController;
use App\Http\Controllers\Client\InvoiceController;
use App\Http\Controllers\Client\InvoicePageController;
use App\Http\Controllers\Client\ServiceOrderController;
use App\Http\Controllers\Client\OrderWizardController;
use App\Http\Controllers\Client\DocumentController;
use App\Http\Controllers\Client\AdvisorController;
use App\Http\Controllers\Client\MessageController;
use App\Http\Controllers\Client\OrderCommentController;
use App\Http\Controllers\Client\TicketController;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::middleware(['auth', 'verified', 'role:client'])
    ->prefix('portal')
    ->name('portal.')
    ->group(function () {

        Route::get('/', [DashboardController::class, 'index'])
            ->name('dashboard');

        // Cart checkout — see CartController's doc comment. The cart
        // itself (add/remove/view) lives entirely client-side
        // (resources/js/lib/cart.js, localStorage) and its viewing page
        // (/cart, cart.tsx) is public; this is only the authenticated
        // step that turns those items into a real order + payment.
        Route::post('cart/checkout', [CartController::class, 'checkout'])
            ->middleware('throttle:portal-order')
            ->name('cart.checkout');

        // Pay a quote invoice staff raised for the client's quote request —
        // see Client\QuoteInvoiceController. The invoice itself is the public
        // page /invoices/{token}, which posts here once the sender is logged
        // in and verified; the payment then returns to My Orders.
        Route::post('quote-invoices/{token}/pay', [QuoteInvoiceController::class, 'pay'])
            ->where('token', '[A-Za-z0-9]{48}')
            ->middleware('throttle:portal-order')
            ->name('quote-invoices.pay');
        Route::post('quote-invoices/{token}/transfer', [QuoteInvoiceController::class, 'transfer'])
            ->where('token', '[A-Za-z0-9]{48}')
            ->middleware('throttle:portal-order')
            ->name('quote-invoices.transfer');

        // The invoice page behind the admin's invoice email: itemised, and with
        // online (card) and bank-transfer payment for whatever is still unpaid —
        // including a balance. See Client\InvoicePageController.
        Route::get('invoices/{reference}', [InvoicePageController::class, 'show'])
            ->where('reference', 'INV-[A-Za-z0-9-]+')
            ->name('invoices.show');
        Route::post('invoices/{reference}/online', [InvoicePageController::class, 'payOnline'])
            ->where('reference', 'INV-[A-Za-z0-9-]+')
            ->middleware('throttle:portal-order')
            ->name('invoices.pay.online');
        Route::post('invoices/{reference}/transfer', [InvoicePageController::class, 'payTransfer'])
            ->where('reference', 'INV-[A-Za-z0-9-]+')
            ->middleware('throttle:portal-order')
            ->name('invoices.pay.transfer');

        // Post-payment intake collection for a cart checkout — see
        // CartController::intake()'s doc comment. PaystackPaymentController
        // redirects a cart-checkout Engagement's successful payment here
        // instead of the business-registration show page.
        Route::get('cart/{engagement}/intake', [CartController::class, 'intake'])
            ->name('cart.intake');
        Route::post('cart/{engagement}/intake', [CartController::class, 'storeIntake'])
            ->middleware('throttle:portal-order')
            ->name('cart.intake.store');

        // --- Retired: virtual-address, branding-orders, digital-marketing
        // resource routes. Client\VirtualAddressOrderController /
        // Client\BrandingOrderController / Client\DigitalMarketingOrderController
        // and their imports above are removed along with these — every
        // service type is ordered through the unified
        // orders/new wizard + services.store now (see the service-order
        // unification design doc). index/show are redirected to the
        // client's unified order history for anyone with an old
        // bookmark/link; store and virtual-address's request-renewal
        // aren't redirected — nothing client-side posts to them anymore,
        // so there's no form left that needs a target to fall back to.
        Route::redirect('virtual-address', 'portal/services/orders')->name('virtual-address.index');
        Route::redirect('virtual-address/{virtualAddressOrder}', 'portal/services/orders')->name('virtual-address.show');

        Route::redirect('branding-orders', 'portal/services/orders')->name('branding-orders.index');
        Route::redirect('branding-orders/{brandingOrder}', 'portal/services/orders')->name('branding-orders.show');

        Route::redirect('digital-marketing', 'portal/services/orders')->name('digital-marketing.index');
        Route::redirect('digital-marketing/{digitalMarketingOrder}', 'portal/services/orders')->name('digital-marketing.show');

        // business-registration's own index page is retired the same way
        // as the three redirects above — ServiceOrderController::index
        // ("My Orders") now lists business-registration orders (rolled up
        // one row per Engagement) alongside every other order type, so a
        // separate listing page here would just be a second, narrower
        // copy of that same list. show/store/destroy stay: engagement
        // detail, creation, and self-service cancel are still their own
        // flows, just no longer with their own index route.
        //
        // NOT Route::redirect() here, unlike the three above — that
        // helper registers on every HTTP verb (Route::any() under the
        // hood), and this URI also carries the resource's POST store
        // route. Registered first, an `any()` redirect would swallow
        // new business-registration order submissions along with GETs.
        // This is GET-only, so store keeps working.
        Route::get('business-registration', fn () => redirect()->route('portal.services.index'))
            ->name('business-registration.index');

        Route::post('business-registration', [BusinessRegistrationController::class, 'store'])
            ->middleware('throttle:portal-order')
            ->name('business-registration.store');

        Route::resource('business-registration', BusinessRegistrationController::class)
            ->parameters(['business-registration' => 'engagement'])
            ->only(['show', 'destroy']);

        // Package orders get the same re-editable responses and comment
        // threads as standalone service orders (see routes below).
        Route::patch('business-registration/{engagement}/answers', [BusinessRegistrationController::class, 'updateAnswers'])
            ->middleware('throttle:portal-write')
            ->name('business-registration.answers.update');
        Route::post('business-registration/{engagement}/comments', [OrderCommentController::class, 'storeForEngagement'])
            ->middleware('throttle:portal-write')
            ->name('business-registration.comments.store');

        Route::post('payments/{type}/{id}', [PaymentController::class, 'store'])
            ->middleware('throttle:portal-order')
            ->name('payments.store');

        Route::post('payments/{type}/{id}/paystack', [PaystackPaymentController::class, 'initialize'])
            ->middleware('throttle:portal-order')
            ->name('payments.paystack.initialize');

        Route::get('payments/paystack/callback', [PaystackPaymentController::class, 'callback'])
            ->name('payments.paystack.callback');
       

        Route::get('payments/{payment}/invoice', [InvoiceController::class, 'download'])
            ->name('payments.invoice.download');

        Route::get('payments/{payment}/invoice/preview', [InvoiceController::class, 'preview'])
            ->name('payments.invoice.preview');

        // The proof of payment the client uploaded with a bank transfer.
        Route::get('payments/{payment}/proof', [PaymentController::class, 'proof'])
            ->name('payments.proof');

        // Single guided entry point for both business-registration
        // packages and a-la-carte services. Submission still goes
        // through the existing business-registration/services store
        // routes below — this only renders the step-by-step UI.
        Route::get('orders/new', [OrderWizardController::class, 'create'])
            ->name('orders.new');

        // Domain-availability check moved to the public domain-name-search
        // route in web.php (guest-accessible, same as cac-name-search) —
        // the wizard's domain-search step just calls that shared route
        // now instead of a portal-only duplicate.

        // Documents — a client uploads supporting docs against their own
        // engagement OR a standalone service order (documentable is now
        // polymorphic — see Document::DOCUMENTABLE_TYPES). Deliberately
        // no index/update here: clients see their docs inline on the
        // relevant order's own Show page, and can only replace a
        // rejected/missing doc by re-posting store(), not edit an
        // existing row.
        Route::post('documents', [DocumentController::class, 'store'])
            ->middleware('throttle:portal-upload')
            ->name('documents.store');
        Route::get('documents/{document}/preview', [DocumentController::class, 'preview'])
            ->name('documents.preview');
        Route::delete('documents/{document}', [DocumentController::class, 'destroy'])
            ->name('documents.destroy');
        // Swap the file on one of the client's own pending/rejected
        // documents. POST, not PATCH — it carries a multipart file.
        Route::post('documents/{document}/replace', [DocumentController::class, 'replace'])
            ->middleware('throttle:portal-upload')
            ->name('documents.replace');

        Route::get('services', [ServiceOrderController::class, 'browse'])
            ->name('services.browse');
        Route::post('services', [ServiceOrderController::class, 'store'])
            ->middleware('throttle:portal-order')
            ->name('services.store');
        Route::get('services/orders', [ServiceOrderController::class, 'index'])
            ->name('services.index');
        Route::get('services/orders/{serviceOrder}', [ServiceOrderController::class, 'show'])
            ->name('services.show');
        // Re-edit the client's own intake answers / order notes.
        Route::patch('services/orders/{serviceOrder}/answers', [ServiceOrderController::class, 'updateAnswers'])
            ->middleware('throttle:portal-write')
            ->name('services.answers.update');
        // Comment threads on the order's documents and answers.
        Route::post('services/orders/{serviceOrder}/comments', [OrderCommentController::class, 'store'])
            ->middleware('throttle:portal-write')
            ->name('services.comments.store');
        Route::delete('services/comments/{comment}', [OrderCommentController::class, 'destroy'])
            ->name('services.comments.destroy');

        // Customer-service tickets: pick a department, send a report, follow
        // the thread. Every message either side writes is also emailed to the
        // other (see App\Support\Tickets). `support/create` is registered
        // before `support/{ticket}` so it isn't read as a ticket id.
        Route::get('support', [TicketController::class, 'index'])
            ->name('support.index');
        Route::get('support/create', [TicketController::class, 'create'])
            ->name('support.create');
        Route::post('support', [TicketController::class, 'store'])
            ->middleware('throttle:portal-write')
            ->name('support.store');
        Route::get('support/{ticket}', [TicketController::class, 'show'])
            ->name('support.show');
        Route::get('support/{ticket}/attachments/{attachment}', [TicketController::class, 'attachment'])
            ->name('support.attachments.show');
        Route::post('support/{ticket}/messages', [TicketController::class, 'reply'])
            ->middleware('throttle:portal-write')
            ->name('support.reply');
        Route::patch('support/{ticket}/close', [TicketController::class, 'close'])
            ->middleware('throttle:portal-write')
            ->name('support.close');
        Route::patch('support/{ticket}/reopen', [TicketController::class, 'reopen'])
            ->middleware('throttle:portal-write')
            ->name('support.reopen');

        Route::get('advisor', [AdvisorController::class, 'show'])
            ->name('advisor.show');
        Route::post('advisor/messages', [MessageController::class, 'store'])
            ->middleware('throttle:portal-chat')
            ->name('advisor.messages.store');

    });