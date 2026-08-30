<?php

use App\Http\Controllers\Admin\AdvisorController;
use App\Http\Controllers\Admin\BrandingOrderController;
use App\Http\Controllers\Admin\CacNameSearchController;
use App\Http\Controllers\Admin\ClientController;
use App\Http\Controllers\Admin\ComplianceObligationController;
use App\Http\Controllers\Admin\DigitalMarketingOrderController;
use App\Http\Controllers\Admin\DocumentController;
use App\Http\Controllers\Admin\DomainNameSearchController;
use App\Http\Controllers\Admin\EngagementController;
use App\Http\Controllers\Admin\LocationController;
use App\Http\Controllers\Admin\PackageController;
use App\Http\Controllers\Admin\PackageServiceController;
use App\Http\Controllers\Admin\PaymentController;
use App\Http\Controllers\Admin\ServiceController;
use App\Http\Controllers\Admin\ServiceTypeController;
use App\Http\Controllers\Admin\ModulePermissionController;
use App\Http\Controllers\Admin\VirtualAddressOrderController;
use App\Http\Controllers\Admin\UserController;
use App\Http\Controllers\Admin\VendorController;
use App\Http\Controllers\Admin\JobAssignmentController;
use App\Http\Controllers\Admin\VendorJobController;
use App\Http\Controllers\Admin\InvoiceController;
use App\Http\Controllers\Admin\ServiceOrderController;
use App\Http\Controllers\Admin\AdvisorHeartbeatController;
use App\Http\Controllers\Admin\GuestChatController;
use App\Models\Module;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;
use App\Http\Controllers\Admin\AdvisorChatController;

/*
|--------------------------------------------------------------------------
| Admin routes
|--------------------------------------------------------------------------
|
| Two layers of role gating:
|  1. The group below (admin,staff,agent,vendor) is the baseline — "is
|     this an internal account at all". Excludes 'client', routed to
|     routes/client.php instead.
|  2. Each resource below is gated by ->middleware('module:key') instead
|     of a hardcoded role list — App\Http\Middleware\EnsureModuleAccess
|     looks up the matching Module row's `roles` JSON column at request
|     time. Admin always passes regardless of what's stored. Manage which
|     roles have which modules at /admin/roles (admin-only, ModuleSeeder
|     sets the starting state — see that file for the default mapping).
|  Structural routes (the dashboards themselves, and /admin/roles) stay on
|  the static 'role:' middleware — they aren't toggleable modules.
*/
Route::middleware(['auth', 'verified', 'role:admin,staff,agent,vendor'])
    ->prefix('admin')
    ->name('admin.')
    ->group(function () {

        // Single-page admin dashboard (admin-layout.tsx), which switches
        // between modules client-side. Admin-only — staff/agent/vendor
        // land on their own dashboards below instead.
        Route::get('/', fn () => Inertia::render('admin/dashboard'))
            ->middleware('role:admin')
            ->name('dashboard');

        // Roles & Modules — lets admin add/remove which roles can reach
        // which module. Deliberately plain role:admin, not module:-gated
        // itself: gating the permission screen through the permission
        // system it controls would let an admin accidentally lock
        // everyone (including themselves) out of managing permissions.
        Route::get('roles', [ModulePermissionController::class, 'index'])
            ->middleware('role:admin')
            ->name('roles.index');
        Route::patch('roles/{module}', [ModulePermissionController::class, 'update'])
            ->middleware('role:admin')
            ->name('roles.update');

        // Per-role landing dashboards. Quick-links are generated from the
        // Module table (Module::accessibleTo($role)) rather than a
        // hardcoded list, so if admin revokes a module from a role via
        // /admin/roles, it disappears from that role's dashboard on the
        // next load instead of linking to a page that now 403s.
        Route::get('staff', fn () => Inertia::render('admin/dashboards/staff', [
            'modules' => Module::accessibleTo('staff')->map(fn (Module $m) => [
                'label' => $m->label, 'description' => $m->description, 'route' => $m->route_name,
            ])->values(),
        ]))->middleware('role:staff')->name('staff.dashboard'); 

        Route::get('agent', fn () => Inertia::render('admin/dashboards/agent', [
            'modules' => Module::accessibleTo('agent')->map(fn (Module $m) => [
                'label' => $m->label, 'description' => $m->description, 'route' => $m->route_name,
            ])->values(),
        ]))->middleware('role:agent')->name('advisor.dashboard');

        Route::get('vendor', fn () => Inertia::render('admin/dashboards/vendor', [
            'modules' => Module::accessibleTo('vendor')->map(fn (Module $m) => [
                'label' => $m->label, 'description' => $m->description, 'route' => $m->route_name,
            ])->values(),
        ]))->middleware('role:vendor')->name('vendor.dashboard');

        // Clients — no create/store; a client record is only ever produced
        // via the public registration flow (RegisterModal signup).
        Route::resource('clients', ClientController::class)
            ->only(['index', 'show', 'update', 'destroy'])
            ->middleware('module:clients');

        Route::patch('clients/{client}/assign-advisor', [ClientController::class, 'assignAdvisor'])
            ->middleware('module:clients')
            ->name('clients.assign-advisor');

        // Advisors
        Route::resource('advisors', AdvisorController::class)
            ->only(['index', 'store', 'update', 'destroy'])
            ->middleware('module:advisors');

        // Vendors — a distinct business entity (vendor company/contact
        // records) from the 'vendor' UserRole (renamed from 'advisor');
        // gated by its own 'vendors' module, not tied to that role.
        Route::resource('vendors', VendorController::class)
            ->only(['index', 'store', 'update', 'destroy'])
            ->middleware('module:vendors');
        Route::post('vendors/{vendor}/create-login', [VendorController::class, 'createLogin'])
            ->middleware('module:vendors')
            ->name('vendors.create-login');

        // Packages (the catalog)
        Route::resource('packages', PackageController::class)
            ->only(['index', 'show', 'store', 'update', 'destroy'])
            ->middleware('module:packages');

         // Package services — attaching/detaching/reordering the services
        // that make up a single package (the package_service pivot).
        Route::put('packages/{package}/services', [PackageServiceController::class, 'sync'])
            ->name('packages.services.sync')
            ->middleware('module:packages');
        Route::post('packages/{package}/services', [PackageServiceController::class, 'attach'])
            ->name('packages.services.attach')
            ->middleware('module:packages');
        Route::delete('packages/{package}/services/{service}', [PackageServiceController::class, 'detach'])
            ->name('packages.services.detach')
            ->middleware('module:packages');

        // Service types — a standalone lookup/reference table. NOT
        // currently a foreign key on services (services.service_type is
        // still its own enum, per create_services_table) — this manages
        // service_types as an independent list, not a live filter on
        // Service. Controller argument is $serviceType, not the resource
        // default {service_type} — override so implicit binding resolves.
        Route::resource('service-types', ServiceTypeController::class)
            ->parameters(['service-types' => 'serviceType'])
            ->only(['index', 'store', 'update', 'destroy'])
            ->middleware('module:service-types');
        Route::patch('service-types/{serviceType}/restore', [ServiceTypeController::class, 'restore'])
            ->name('service-types.restore')
            ->middleware('module:service-types');
        Route::patch('service-types/{serviceType}/toggle-active', [ServiceTypeController::class, 'toggleActive'])
            ->name('service-types.toggle-active')
            ->middleware('module:service-types');

        // Services — the individual line items that packages are built
        // from (via the package_service pivot above).
        Route::resource('services', ServiceController::class)
            ->only(['index', 'store', 'update', 'destroy'])
            ->middleware('module:services');
        Route::patch('services/{service}/restore', [ServiceController::class, 'restore'])
            ->name('services.restore')
            ->middleware('module:services');
        Route::patch('services/{service}/toggle-active', [ServiceController::class, 'toggleActive'])
            ->name('services.toggle-active')
            ->middleware('module:services');


        // Engagements
        Route::resource('engagements', EngagementController::class)
            ->only(['index', 'store', 'update', 'destroy'])
            ->middleware('module:engagements');
        Route::patch('engagements/{engagement}/assign-advisor', [EngagementController::class, 'assignAdvisor'])
            ->middleware('module:engagements')
            ->name('engagements.assign-advisor');

        // Documents
        Route::resource('documents', DocumentController::class)
            ->only(['index', 'store', 'destroy'])
            ->middleware('module:documents');
        Route::patch('documents/{document}/approve', [DocumentController::class, 'approve'])
            ->middleware('module:documents')
            ->name('documents.approve');
        Route::patch('documents/{document}/reject', [DocumentController::class, 'reject'])
            ->middleware('module:documents')
            ->name('documents.reject');
        Route::get('documents/{document}/preview', [DocumentController::class, 'preview'])
            ->middleware('module:documents')
            ->name('documents.preview');

        // // Payments — read-only list plus the manual bank-transfer confirm action.
        // Route::resource('payments', PaymentController::class)
        //     ->only(['index'])
        //     ->middleware('module:payments');
        // Route::patch('payments/{payment}/confirm', [PaymentController::class, 'confirm'])
        //     ->middleware('module:payments')
        //     ->name('payments.confirm');

        // Payments — read-only list plus the manual bank-transfer confirm action.
        Route::resource('payments', PaymentController::class)
            ->only(['index'])
            ->middleware('module:payments');
        Route::patch('payments/{payment}/confirm', [PaymentController::class, 'confirm'])
            ->middleware('module:payments')
            ->name('payments.confirm');
        Route::get('payments/{payment}/invoice', [InvoiceController::class, 'download'])
            ->middleware('module:payments')
            ->name('payments.invoice.download');

        Route::get('payments/{payment}/invoice/preview', [InvoiceController::class, 'preview'])
            ->middleware('module:payments')
            ->name('payments.invoice.preview');

        // CAC name searches — log of business-name availability checks run
        // through the public name-search tool (Prembly API). Read-only for
        // admin (records are created automatically at search time, not
        // authored), plus a destroy for pruning old/junk entries.
        Route::resource('cac-name-searches', CacNameSearchController::class)
            ->parameters(['cac-name-searches' => 'cacNameSearch'])
            ->only(['index', 'destroy'])
            ->middleware('module:cac-name-searches');
        // Toggles which API (Prembly/Mono) powers the public name-search
        // endpoint — see CacNameSearchServiceProvider, which reads this
        // same setting on every request.
        Route::patch('cac-name-searches-settings/provider', [CacNameSearchController::class, 'updateProvider'])
            ->middleware('module:cac-name-searches')
            ->name('cac-name-searches.update-provider');

        // Domain name searches — same idea as CAC name searches above,
        // but over Namecheap/SmartWeb availability checks run from the
        // welcome page and the client order wizard's domain-search step.
        // Read-only over the log itself: that table is only ever written
        // by the public/portal DomainNameSearchController, staff just
        // review it (see that controller's doc comment).
        Route::get('domain-name-searches', [DomainNameSearchController::class, 'index'])
            ->middleware('module:domain-name-searches')
            ->name('domain-name-searches.index');
        // Toggles which service (Namecheap/SmartWeb/both) powers the
        // domain-search endpoints — see DomainNameSearchServiceProvider,
        // which reads this same setting on every request.
        Route::patch('domain-name-searches-settings/provider', [DomainNameSearchController::class, 'updateProvider'])
            ->middleware('module:domain-name-searches')
            ->name('domain-name-searches.update-provider');

        // Per-TLD registration pricing catalog — powers the client-facing
        // extension picker (DomainNameSearchController::checkExtensions)
        // and the price shown for a single-domain check. Same module gate
        // as the rest of this section since it's staff managing the same
        // domain-search feature, not a separate concern.
        Route::post('domain-name-searches-settings/tld-prices', [DomainNameSearchController::class, 'storeTldPrice'])
            ->middleware('module:domain-name-searches')
            ->name('domain-name-searches.tld-prices.store');
        Route::patch('domain-name-searches-settings/tld-prices/{tldPrice}', [DomainNameSearchController::class, 'updateTldPrice'])
            ->middleware('module:domain-name-searches')
            ->name('domain-name-searches.tld-prices.update');
        Route::delete('domain-name-searches-settings/tld-prices/{tldPrice}', [DomainNameSearchController::class, 'destroyTldPrice'])
            ->middleware('module:domain-name-searches')
            ->name('domain-name-searches.tld-prices.destroy');

        // Compliance obligations
        // Controller argument is $obligation, not the resource default
        // {compliance_obligation} — override so implicit binding resolves.
        Route::resource('compliance-obligations', ComplianceObligationController::class)
            ->parameters(['compliance-obligations' => 'obligation'])
            ->only(['index', 'store', 'destroy'])
            ->middleware('module:compliance-obligations');
        Route::patch('compliance-obligations/{obligation}/mark-done', [ComplianceObligationController::class, 'markDone'])
            ->middleware('module:compliance-obligations')
            ->name('compliance-obligations.mark-done');
        Route::post('compliance-obligations/{obligation}/send-reminder', [ComplianceObligationController::class, 'sendReminder'])
            ->middleware('module:compliance-obligations')
            ->name('compliance-obligations.send-reminder');

        // Branding orders
        // Controller argument is $brandingOrder, not the resource default
        // {branding_order}.
        Route::resource('branding-orders', BrandingOrderController::class)
            ->parameters(['branding-orders' => 'brandingOrder'])
            ->only(['index', 'store', 'update', 'destroy'])
            ->middleware('module:branding-orders');

        // Locations — the physical addresses virtual address orders get
        // assigned to. No destroy-while-in-use guard here at the route
        // level; the controller blocks deleting a location that still has
        // orders attached.
        Route::resource('locations', LocationController::class)
            ->only(['index', 'store', 'update', 'destroy'])
            ->middleware('module:locations');

        // Virtual address orders
        // Controller argument is $virtualAddressOrder, not the resource
        // default {virtual_address_order}.
        Route::resource('virtual-address', VirtualAddressOrderController::class)
            ->parameters(['virtual-address' => 'virtualAddressOrder'])
            ->only(['index', 'show', 'store', 'update', 'destroy'])
            ->middleware('module:virtual-address');
        Route::patch('virtual-address/{virtualAddressOrder}/renew', [VirtualAddressOrderController::class, 'renew'])
            ->middleware('module:virtual-address')
            ->name('virtual-address.renew');

        // Digital marketing orders
        // Controller argument is $digitalMarketingOrder, not the resource
        // default {digital_marketing_order}.
        Route::resource('digital-marketing', DigitalMarketingOrderController::class)
            ->parameters(['digital-marketing' => 'digitalMarketingOrder'])
            ->only(['index', 'store', 'update', 'destroy'])
            ->middleware('module:digital-marketing');

        // Individual service orders — a la carte purchases from the
        // service catalog, not bundled into a Package.
        Route::resource('service-orders', ServiceOrderController::class)
            ->parameters(['service-orders' => 'serviceOrder'])
            ->only(['index', 'show', 'store', 'update', 'destroy'])
            ->middleware('module:service-orders');

        Route::resource('users', UserController::class)
            ->except(['create', 'edit'])
            ->middleware('module:users');
            //->names('admin.users');

        Route::patch('users/{user}/role', [UserController::class, 'updateRole'])
            ->middleware('module:users')
            ->name('users.updateRole');

        Route::patch('users/{user}/verification', [UserController::class, 'toggleVerification'])
            ->middleware('module:users')
            ->name('users.toggleVerification');
        Route::patch('users/{user}/status', [UserController::class, 'toggleStatus'])
            ->middleware('module:users')
            ->name('users.toggleStatus');

        // Job assignments — staff/admin assign a vendor to a record from
        // branding/digital-marketing/engagements (business registration).
        // One shared endpoint rather than a bespoke action per module.
        Route::post('job-assignments', [JobAssignmentController::class, 'store'])
            ->middleware('role:admin,staff')
            ->name('job-assignments.store');
        Route::patch('job-assignments/{jobAssignment}/status', [JobAssignmentController::class, 'updateStatus'])
            ->middleware('role:admin,staff')
            ->name('job-assignments.update-status');

        // Vendor's own view of assigned jobs + progress recording.
        // Deliberately role:vendor ONLY — unlike the shared vendor
        // dashboard above (role:vendor,agent), agents don't get this;
        // it's the vendor's own work queue, not a shared landing page.
        Route::get('my-jobs', [VendorJobController::class, 'index'])
            ->middleware('role:vendor')
            ->name('vendor.jobs.index');
        Route::patch('my-jobs/{jobAssignment}/progress', [VendorJobController::class, 'updateProgress'])
            ->middleware('role:vendor')
            ->name('vendor.jobs.update-progress');

       Route::middleware('role:agent,admin')->prefix('advisor-chat')->name('advisor-chat.')->group(function () {
            Route::get('/', [AdvisorChatController::class, 'index'])->name('index');
            Route::get('{client}', [AdvisorChatController::class, 'show'])->name('show');
            Route::post('{client}/messages', [AdvisorChatController::class, 'store'])->name('messages.store');
        });

        Route::middleware('role:agent,admin')->prefix('guest-chat')->name('guest-chat.')->group(function () {
            Route::get('/', [GuestChatController::class, 'index'])->name('index');
            Route::patch('{guestConversation}/claim', [GuestChatController::class, 'claim'])->name('claim');
            Route::get('{guestConversation}', [GuestChatController::class, 'show'])->name('show');
            Route::post('{guestConversation}/messages', [GuestChatController::class, 'store'])->name('messages.store');
        });

        Route::post('advisor/heartbeat', [AdvisorHeartbeatController::class, 'ping'])
            ->middleware('role:agent,admin')
            ->name('advisor.heartbeat');

    });