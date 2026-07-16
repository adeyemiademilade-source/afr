<?php

use App\Http\Controllers\Admin\AdvisorController;
use App\Http\Controllers\Admin\BrandingOrderController;
use App\Http\Controllers\Admin\ClientController;
use App\Http\Controllers\Admin\ComplianceObligationController;
use App\Http\Controllers\Admin\DigitalMarketingOrderController;
use App\Http\Controllers\Admin\DocumentController;
use App\Http\Controllers\Admin\EngagementController;
use App\Http\Controllers\Admin\LocationController;
use App\Http\Controllers\Admin\PackageController;
use App\Http\Controllers\Admin\PaymentController;
use App\Http\Controllers\Admin\VirtualAddressOrderController;
use App\Http\Controllers\Admin\UserController;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

/*
|--------------------------------------------------------------------------
| Admin routes
|--------------------------------------------------------------------------
|
| Adjust the 'role:admin,agent' middleware to match whatever your
| EnsureUserHasRole middleware actually expects (alias + argument format).
*/
Route::middleware(['auth', 'role:admin,agent'])
    ->prefix('admin')
    ->name('admin.')
    ->group(function () {

        // Single-page admin dashboard (admin-layout.tsx), which switches
        // between modules client-side. Wire in whatever initial data each
        // module needs, or have the frontend hit the resource endpoints
        // below via Inertia partial reloads / fetch as modules are opened.
        Route::get('/', fn () => Inertia::render('admin/dashboard'))
            ->name('dashboard');

        // Clients — no create/store; a client record is only ever produced
        // via the public registration flow (RegisterModal signup).
        Route::resource('clients', ClientController::class)
            ->only(['index', 'show', 'update', 'destroy']);

        // Advisors
        Route::resource('advisors', AdvisorController::class)
            ->only(['index', 'store', 'update', 'destroy']);

        // Packages (the catalog)
        Route::resource('packages', PackageController::class)
            ->only(['index', 'store', 'update', 'destroy']);

        // Engagements
        Route::resource('engagements', EngagementController::class)
            ->only(['index', 'store', 'update', 'destroy']);
        Route::patch('engagements/{engagement}/assign-advisor', [EngagementController::class, 'assignAdvisor'])
            ->name('engagements.assign-advisor');

        // Documents
        Route::resource('documents', DocumentController::class)
            ->only(['index', 'store', 'destroy']);
        Route::patch('documents/{document}/approve', [DocumentController::class, 'approve'])
            ->name('documents.approve');
        Route::patch('documents/{document}/reject', [DocumentController::class, 'reject'])
            ->name('documents.reject');

        // Payments — read-only list plus the manual bank-transfer confirm action.
        Route::resource('payments', PaymentController::class)
            ->only(['index']);
        Route::patch('payments/{payment}/confirm', [PaymentController::class, 'confirm'])
            ->name('payments.confirm');

        // Compliance obligations
        // Controller argument is $obligation, not the resource default
        // {compliance_obligation} — override so implicit binding resolves.
        Route::resource('compliance-obligations', ComplianceObligationController::class)
            ->parameters(['compliance-obligations' => 'obligation'])
            ->only(['index', 'store', 'destroy']);
        Route::patch('compliance-obligations/{obligation}/mark-done', [ComplianceObligationController::class, 'markDone'])
            ->name('compliance-obligations.mark-done');
        Route::post('compliance-obligations/{obligation}/send-reminder', [ComplianceObligationController::class, 'sendReminder'])
            ->name('compliance-obligations.send-reminder');

        // Branding orders
        // Controller argument is $brandingOrder, not the resource default
        // {branding_order}.
        Route::resource('branding-orders', BrandingOrderController::class)
            ->parameters(['branding-orders' => 'brandingOrder'])
            ->only(['index', 'store', 'update', 'destroy']);

        // Locations — the physical addresses virtual address orders get
        // assigned to. No destroy-while-in-use guard here at the route
        // level; the controller blocks deleting a location that still has
        // orders attached.
        Route::resource('locations', LocationController::class)
            ->only(['index', 'store', 'update', 'destroy']);

        // Virtual address orders
        // Controller argument is $virtualAddressOrder, not the resource
        // default {virtual_address_order}.
        Route::resource('virtual-address', VirtualAddressOrderController::class)
            ->parameters(['virtual-address' => 'virtualAddressOrder'])
            ->only(['index', 'show', 'store', 'update', 'destroy']);
        Route::patch('virtual-address/{virtualAddressOrder}/renew', [VirtualAddressOrderController::class, 'renew'])
            ->name('virtual-address.renew');

        // Digital marketing orders
        // Controller argument is $digitalMarketingOrder, not the resource
        // default {digital_marketing_order}.
        Route::resource('digital-marketing', DigitalMarketingOrderController::class)
            ->parameters(['digital-marketing' => 'digitalMarketingOrder'])
            ->only(['index', 'store', 'update', 'destroy']);

        Route::resource('users', UserController::class)
            ->except(['create', 'edit']);
            //->names('admin.users');

        Route::patch('users/{user}/role', [UserController::class, 'updateRole'])
            ->name('admin.users.updateRole');

    });
