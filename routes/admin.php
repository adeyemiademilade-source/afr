<?php

use App\Http\Controllers\Admin\AccountingController;
use App\Http\Controllers\Admin\ExpenseController;
use App\Http\Controllers\Admin\AdvisorController;
use App\Http\Controllers\Admin\AdvisorDashboardController;
use App\Http\Controllers\Admin\AdvisorCaseController;
use App\Http\Controllers\Admin\AdvisorCallController;
use App\Http\Controllers\Admin\CaseDiscussionController;
use App\Http\Controllers\Admin\DocumentRequestController;
use App\Http\Controllers\Admin\AdvisorProfileController;
use App\Http\Controllers\Admin\BrandingOrderController;
use App\Http\Controllers\Admin\BusinessEnquiryController;
use App\Http\Controllers\Admin\CacNameSearchController;
use App\Http\Controllers\Admin\CallBookingController;
use App\Http\Controllers\Admin\NewsletterSubscriberController;
use App\Http\Controllers\Admin\ClientBillingController;
use App\Http\Controllers\Admin\ClientController;
use App\Http\Controllers\Admin\ComplianceObligationController;
use App\Http\Controllers\Admin\DigitalMarketingOrderController;
use App\Http\Controllers\Admin\DocumentController;
use App\Http\Controllers\Admin\DomainNameSearchController;
use App\Http\Controllers\Admin\EngagementController;
use App\Http\Controllers\Admin\HostingServiceController;
use App\Http\Controllers\Admin\KycVerificationController;
use App\Http\Controllers\Admin\TicketController;
use App\Http\Controllers\Admin\TicketDepartmentController;
use App\Http\Controllers\Admin\LocationController;
use App\Http\Controllers\Admin\PackageController;
use App\Http\Controllers\Admin\PackageServiceController;
use App\Http\Controllers\Admin\OrderCommentController;
use App\Http\Controllers\Admin\PaymentController;
use App\Http\Controllers\Admin\QuoteInvoiceController;
use App\Http\Controllers\Admin\QuoteRequestController;
use App\Http\Controllers\Admin\ServiceController;
use App\Http\Controllers\Admin\ServiceGroupController;
use App\Http\Controllers\Admin\ServicePhaseController;
use App\Http\Controllers\Admin\ServiceTypeController;
use App\Http\Controllers\Admin\ModulePermissionController;
use App\Http\Controllers\Admin\VirtualAddressOrderController;
use App\Http\Controllers\Admin\UserController;
use App\Http\Controllers\Admin\VendorAgreementAdminController;
use App\Http\Controllers\Admin\VendorAgreementController;
use App\Http\Controllers\Admin\VendorController;
use App\Http\Controllers\Admin\VendorDashboardController;
use App\Http\Controllers\Admin\VendorEarningsController;
use App\Http\Controllers\Admin\JobAssignmentController;
use App\Http\Controllers\Admin\VendorJobController;
use App\Http\Controllers\Admin\VendorOnboardingController;
use App\Http\Controllers\Admin\VendorProfileController;
use App\Http\Controllers\Admin\VendorPaymentController;
use App\Http\Controllers\Admin\VendorChatController;
use App\Http\Controllers\Admin\InvoiceController;
use App\Http\Controllers\Admin\ServiceOrderController;
use App\Http\Controllers\Admin\AdvisorHeartbeatController;
use App\Http\Controllers\Admin\GuestChatController;
use App\Http\Controllers\Admin\PageController;
use App\Http\Controllers\Admin\PageSectionController;
use App\Http\Controllers\Admin\ArticleController;
use App\Models\Module;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;
use App\Http\Controllers\Admin\AdvisorChatController;
use App\Http\Controllers\Admin\DashboardController;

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

        // Admin overview — revenue, orders, compliance and vendor health
        // rolled up across modules. Admin-only — staff/agent/vendor land
        // on their own lighter dashboards below instead.
        Route::get('/', [DashboardController::class, 'index'])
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

        // Advisor's portal home — mirrors the vendor dashboard just
        // below: an always-on link to the advisor's own work queue
        // (My Cases) plus whatever modules admin has granted the agent
        // role (now just the communication tools — see ModuleSeeder).
        // Renders admin/dashboards/advisor (previously an unused
        // duplicate of admin/dashboards/agent — repurposed here rather
        // than left dead).
        Route::get('agent', [AdvisorDashboardController::class, 'index'])
            ->middleware('role:agent')->name('advisor.dashboard');

        // Vendor's portal home — rollup of their own jobs, invoices and
        // payments (see VendorDashboardController / App\Support\VendorJobs).
        Route::get('vendor', [VendorDashboardController::class, 'index'])
            ->middleware('role:vendor')->name('vendor.dashboard');

        // Clients — normally produced by the public registration flow
        // (RegisterModal signup), but an admin can also onboard one by hand:
        // create/store build the login + CRM record and email the welcome
        // message. The billing routes below put services on a client's
        // account, record payments and email invoices.
        Route::resource('clients', ClientController::class)
            ->only(['index', 'create', 'store', 'show', 'update', 'destroy'])
            ->middleware('module:clients');

        Route::post('clients/{client}/resend-welcome', [ClientController::class, 'resendWelcome'])
            ->middleware('module:clients')
            ->name('clients.resend-welcome');

        Route::post('clients/{client}/orders', [ClientBillingController::class, 'addService'])
            ->middleware('module:clients')
            ->name('clients.orders.store');

        Route::post('clients/{client}/orders/{order}/payments', [ClientBillingController::class, 'recordPayment'])
            ->middleware('module:clients')
            ->name('clients.orders.payments.store');

        Route::put('clients/{client}/bundles/{engagement}', [ClientBillingController::class, 'updateBundle'])
            ->middleware('module:clients')
            ->name('clients.bundles.update');

        Route::post('clients/{client}/bundles/{engagement}/payments', [ClientBillingController::class, 'recordBundlePayment'])
            ->middleware('module:clients')
            ->name('clients.bundles.payments.store');

        Route::post('clients/{client}/invoices', [ClientBillingController::class, 'sendInvoice'])
            ->middleware('module:clients')
            ->name('clients.invoices.send');

        Route::patch('clients/{client}/assign-advisor', [ClientController::class, 'assignAdvisor'])
            ->middleware('module:clients')
            ->name('clients.assign-advisor');

        // Advisors — onboarding mirrors Vendors below: store() invites
        // (creates the login + a pending Advisor record), the advisor
        // completes the rest of their own profile at
        // /admin/my-advisor-profile (AdvisorProfileController), and
        // verify()/reject() here are admin's review step.
        Route::resource('advisors', AdvisorController::class)
            ->only(['index', 'show', 'store', 'update', 'destroy'])
            ->middleware('module:advisors');
        Route::get('advisors/{advisor}/document', [AdvisorController::class, 'document'])
            ->middleware('module:advisors')
            ->name('advisors.document');
        Route::patch('advisors/{advisor}/verify', [AdvisorController::class, 'verify'])
            ->middleware('module:advisors')
            ->name('advisors.verify');
        Route::patch('advisors/{advisor}/reject', [AdvisorController::class, 'reject'])
            ->middleware('module:advisors')
            ->name('advisors.reject');

        // Vendors — a distinct business entity (vendor company/contact
        // records) from the 'vendor' UserRole (renamed from 'advisor');
        // gated by its own 'vendors' module, not tied to that role.
        Route::resource('vendors', VendorController::class)
            ->only(['index', 'show', 'store', 'update', 'destroy'])
            ->middleware('module:vendors');
        // Edit the partnership agreement vendors accept at onboarding step 3.
        // Admin only — these are the legal terms.
        Route::get('vendor-agreement', [VendorAgreementAdminController::class, 'edit'])
            ->middleware(['module:vendors', 'role:admin'])
            ->name('vendor-agreement.edit');
        Route::put('vendor-agreement', [VendorAgreementAdminController::class, 'update'])
            ->middleware(['module:vendors', 'role:admin'])
            ->name('vendor-agreement.update');
        Route::post('vendors/{vendor}/create-login', [VendorController::class, 'createLogin'])
            ->middleware('module:vendors')
            ->name('vendors.create-login');
        Route::patch('vendors/{vendor}/status', [VendorController::class, 'toggleStatus'])
            ->middleware('module:vendors')
            ->name('vendors.toggleStatus');
        Route::get('vendors/{vendor}/document', [VendorController::class, 'document'])
            ->middleware('module:vendors')
            ->name('vendors.document');
        // Onboarding workflow (Vendor_Onboarding_Workflow.docx): review ->
        // screening -> (vendor accepts the agreement) -> service mapping ->
        // activation, plus suspend/reinstate. 'reject' below is "request
        // changes". Replaces the old one-click vendors.verify.
        Route::patch('vendors/{vendor}/start-review', [VendorOnboardingController::class, 'startReview'])
            ->middleware('module:vendors')
            ->name('vendors.start-review');
        Route::patch('vendors/{vendor}/approve-screening', [VendorOnboardingController::class, 'approveScreening'])
            ->middleware('module:vendors')
            ->name('vendors.approve-screening');
        Route::put('vendors/{vendor}/services', [VendorOnboardingController::class, 'mapServices'])
            ->middleware('module:vendors')
            ->name('vendors.services.map');
        Route::patch('vendors/{vendor}/activate', [VendorOnboardingController::class, 'activate'])
            ->middleware('module:vendors')
            ->name('vendors.activate');
        Route::patch('vendors/{vendor}/suspend', [VendorOnboardingController::class, 'suspend'])
            ->middleware('module:vendors')
            ->name('vendors.suspend');
        Route::patch('vendors/{vendor}/reinstate', [VendorOnboardingController::class, 'reinstate'])
            ->middleware('module:vendors')
            ->name('vendors.reinstate');
        Route::get('vendors/{vendor}/documents/{document}', [VendorOnboardingController::class, 'document'])
            ->middleware('module:vendors')
            ->name('vendors.documents.show');
        Route::patch('vendors/{vendor}/reject', [VendorController::class, 'reject'])
            ->middleware('module:vendors')
            ->name('vendors.reject');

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

        // The header Services dropdown's structure: primary categories
        // (START / OPERATE / GROW) and the groups inside them. Managed from the
        // Service Types screen (Manage categories / Dropdown groups), so they
        // share its `service-types` module permission.
        Route::resource('service-phases', ServicePhaseController::class)
            ->parameters(['service-phases' => 'servicePhase'])
            ->only(['store', 'update', 'destroy'])
            ->middleware('module:service-types');
        Route::resource('service-groups', ServiceGroupController::class)
            ->parameters(['service-groups' => 'serviceGroup'])
            ->only(['store', 'update', 'destroy'])
            ->middleware('module:service-types');

        // Pages — the unified content module for every marketing page
        // (home, about, services, packages, team, blog, faqs, contacts,
        // business-registration, document-templates). 'create'/'show'
        // aren't separate screens: a new page is created inline from the
        // index list, and 'edit' (the section editor) doubles as the
        // detail view.
        Route::resource('pages', PageController::class)
            ->only(['index', 'store', 'edit', 'update', 'destroy'])
            ->middleware('module:pages');

        Route::post('pages/{page}/sections', [PageSectionController::class, 'store'])
            ->name('pages.sections.store')
            ->middleware('module:pages');
        Route::put('pages/{page}/sections/{section}', [PageSectionController::class, 'update'])
            ->name('pages.sections.update')
            ->middleware('module:pages');
        Route::delete('pages/{page}/sections/{section}', [PageSectionController::class, 'destroy'])
            ->name('pages.sections.destroy')
            ->middleware('module:pages');
        Route::post('pages/{page}/sections/reorder', [PageSectionController::class, 'reorder'])
            ->name('pages.sections.reorder')
            ->middleware('module:pages');
        Route::post('pages/images', [PageSectionController::class, 'uploadImage'])
            ->name('pages.images.upload')
            ->middleware('module:pages');

        // Articles — blog posts, business guides, and document template
        // articles (see Article model docblock). Grouped under the same
        // "Website Pages" sidebar section as Pages, since both are
        // marketing-site content, but its own module/permission so it can
        // be granted independently (e.g. to a content writer who
        // shouldn't touch page layout/SEO settings).
        Route::resource('articles', ArticleController::class)
            ->except(['show', 'create', 'edit'])
            ->middleware('module:articles');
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
        Route::delete('services/{service}/force', [ServiceController::class, 'forceDelete'])
            ->name('services.force-delete')
            ->middleware('module:services');
        Route::patch('services/{service}/toggle-active', [ServiceController::class, 'toggleActive'])
            ->name('services.toggle-active')
            ->middleware('module:services');


        // Engagements
        Route::resource('engagements', EngagementController::class)
            ->only(['index', 'show', 'store', 'update', 'destroy'])
            ->middleware('module:engagements');
        Route::patch('engagements/{engagement}/assign-advisor', [EngagementController::class, 'assignAdvisor'])
            ->middleware('module:engagements')
            ->name('engagements.assign-advisor');
        Route::post('engagements/{engagement}/notes', [EngagementController::class, 'addNote'])
            ->middleware('module:engagements')
            ->name('engagements.notes.store');
        // Internal discussion of the case (advisors + admin; never the client).
        Route::post('engagements/{engagement}/discussion', [CaseDiscussionController::class, 'storeForEngagementAsStaff'])
            ->middleware('module:engagements')
            ->name('engagements.discussion.store');
        // Ask the client for one more document, on the case or one of its filings.
        Route::post('engagements/{engagement}/document-requests', [DocumentRequestController::class, 'storeForEngagement'])
            ->middleware('module:engagements')
            ->name('engagements.document-requests.store');
        Route::delete('engagements/{engagement}/document-requests/{documentRequest}', [DocumentRequestController::class, 'destroyForEngagement'])
            ->middleware('module:engagements')
            ->name('engagements.document-requests.destroy');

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

        // Payments — the list, recording a payment by hand (cash, a transfer
        // that never went through the client portal) and correcting one,
        // plus the manual bank-transfer confirm action below.
        Route::resource('payments', PaymentController::class)
            ->only(['index', 'store', 'update'])
            ->middleware('module:payments');
        Route::patch('payments/{payment}/confirm', [PaymentController::class, 'confirm'])
            ->middleware('module:payments')
            ->name('payments.confirm');
        // VAT % and payment-gateway fee policy (admin role only — checked in the action).
        Route::patch('payments-settings/charges', [PaymentController::class, 'updateCharges'])
            ->middleware('module:payments')
            ->name('payments.update-charges');
        // Refund a successful payment — flips the payment (and the order it
        // paid) to "refunded". Same module gate as confirming one.
        Route::patch('payments/{payment}/refund', [PaymentController::class, 'refund'])
            ->middleware('module:payments')
            ->name('payments.refund');
        Route::get('payments/{payment}/invoice', [InvoiceController::class, 'download'])
            ->middleware('module:payments')
            ->name('payments.invoice.download');

        Route::get('payments/{payment}/invoice/preview', [InvoiceController::class, 'preview'])
            ->middleware('module:payments')
            ->name('payments.invoice.preview');

        // Proof of payment uploaded with a client's bank transfer.
        Route::get('payments/{payment}/proof', [PaymentController::class, 'proof'])
            ->middleware('module:payments')
            ->name('payments.proof');

        // Accounting — profit & loss, the money ledger and operating
        // expenses, all read from payments / vendor_payments / expenses
        // (see App\Support\Accounting). Admin-only by default; grant it to
        // staff at /admin/roles. The expenses resource is the only thing
        // here that writes. Update is a PUT sent as a multipart POST
        // (_method=put) so a receipt can be attached.
        Route::get('accounting', [AccountingController::class, 'index'])
            ->middleware('module:accounting')
            ->name('accounting.index');
        Route::get('accounting/ledger', [AccountingController::class, 'ledger'])
            ->middleware('module:accounting')
            ->name('accounting.ledger');
        Route::get('accounting/ledger/export', [AccountingController::class, 'export'])
            ->middleware('module:accounting')
            ->name('accounting.ledger.export');
        Route::resource('accounting/expenses', ExpenseController::class)
            ->names('accounting.expenses')
            ->only(['index', 'store', 'update', 'destroy'])
            ->middleware('module:accounting');
        Route::get('accounting/expenses/{expense}/receipt', [ExpenseController::class, 'receipt'])
            ->middleware('module:accounting')
            ->name('accounting.expenses.receipt');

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
        // Price per API call (₦) by provider — stamped on each new search as
        // its cost, which Accounting reads as an expense.
        Route::patch('cac-name-searches-settings/prices', [CacNameSearchController::class, 'updatePrices'])
            ->middleware('module:cac-name-searches')
            ->name('cac-name-searches.update-prices');
        // Prepaid wallet per provider: record top-ups/corrections, see the
        // balance (funded minus priced calls).
        Route::patch('cac-name-searches-settings/low-balance', [CacNameSearchController::class, 'updateLowBalanceThreshold'])
            ->middleware('module:cac-name-searches')
            ->name('cac-name-searches.update-low-balance');
        Route::post('cac-name-searches-settings/wallet', [CacNameSearchController::class, 'storeWalletEntry'])
            ->middleware('module:cac-name-searches')
            ->name('cac-name-searches.wallet.store');
        Route::post('cac-name-searches-settings/wallet/reconcile', [CacNameSearchController::class, 'reconcileWallet'])
            ->middleware('module:cac-name-searches')
            ->name('cac-name-searches.wallet.reconcile');
        Route::delete('cac-name-searches-settings/wallet/{entry}', [CacNameSearchController::class, 'destroyWalletEntry'])
            ->middleware('module:cac-name-searches')
            ->name('cac-name-searches.wallet.destroy');
        Route::patch('cac-name-searches/{cacNameSearch}/cost', [CacNameSearchController::class, 'updateCost'])
            ->middleware('module:cac-name-searches')
            ->name('cac-name-searches.update-cost');

        // KYC verification (BVN / NIN via Interswitch; TIN via the free JTB
        // portal, recorded by hand). Open to admin, staff and advisors
        // through the 'kyc-verifications' module; an advisor only ever sees
        // the checks they ran themselves — scoping lives in the controller.
        Route::get('kyc-verifications', [KycVerificationController::class, 'index'])
            ->middleware('module:kyc-verifications')
            ->name('kyc-verifications.index');
        Route::post('kyc-verifications/lookup', [KycVerificationController::class, 'lookup'])
            ->middleware('module:kyc-verifications')
            ->name('kyc-verifications.lookup');
        Route::patch('kyc-verifications/settings', [KycVerificationController::class, 'updateSettings'])
            ->middleware('module:kyc-verifications')
            ->name('kyc-verifications.update-settings');
        Route::post('kyc-verifications/tin', [KycVerificationController::class, 'recordTin'])
            ->middleware('module:kyc-verifications')
            ->name('kyc-verifications.record-tin');

        // Support tickets — the department side of the client portal's
        // customer-service tickets. Open to admin, staff and advisors through
        // the 'tickets' module; what each can see is scoped by department in
        // the controller (Ticket::scopeVisibleTo). Department set-up (who
        // works which queue, shared inbox) is admin-only, checked there.
        Route::get('tickets', [TicketController::class, 'index'])
            ->middleware('module:tickets')
            ->name('tickets.index');
        Route::get('tickets/{ticket}', [TicketController::class, 'show'])
            ->middleware('module:tickets')
            ->name('tickets.show');
        Route::get('tickets/{ticket}/attachments/{attachment}', [TicketController::class, 'attachment'])
            ->middleware('module:tickets')
            ->name('tickets.attachments.show');
        Route::post('tickets/{ticket}/messages', [TicketController::class, 'reply'])
            ->middleware(['module:tickets', 'throttle:60,1'])
            ->name('tickets.reply');
        Route::patch('tickets/{ticket}', [TicketController::class, 'update'])
            ->middleware('module:tickets')
            ->name('tickets.update');
        Route::patch('ticket-departments/{department}', [TicketDepartmentController::class, 'update'])
            ->middleware('module:tickets')
            ->name('tickets.departments.update');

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

        // USD -> NGN rate for converting Namecheap's premium-domain price
        // quotes — see DomainNameSearchController::updateExchangeRate().
        Route::patch('domain-name-searches-settings/exchange-rate', [DomainNameSearchController::class, 'updateExchangeRate'])
            ->middleware('module:domain-name-searches')
            ->name('domain-name-searches.update-exchange-rate');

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

        // Custom-quote requests submitted from the Services marketplace
        // section of /packages — read/update only: that table is only
        // ever written by the public QuoteRequestController, staff just
        // review it and update its status as they work it (see
        // Admin\QuoteRequestController's doc comment).
        Route::get('quote-requests', [QuoteRequestController::class, 'index'])
            ->middleware('module:quote-requests')
            ->name('quote-requests.index');
        Route::patch('quote-requests/{quoteRequest}', [QuoteRequestController::class, 'updateStatus'])
            ->middleware('module:quote-requests')
            ->name('quote-requests.update-status');

        // Raise a priced invoice for a quote request, resend it, or cancel
        // it — see Admin\QuoteInvoiceController. Same module gate as the
        // quote requests themselves, so whoever can work a request (admin or
        // staff) can invoice it.
        Route::post('quote-requests/{quoteRequest}/invoices', [QuoteInvoiceController::class, 'store'])
            ->middleware('module:quote-requests')
            ->name('quote-requests.invoices.store');
        Route::post('quote-invoices/{quoteInvoice}/resend', [QuoteInvoiceController::class, 'resend'])
            ->middleware('module:quote-requests')
            ->name('quote-invoices.resend');
        Route::patch('quote-invoices/{quoteInvoice}/cancel', [QuoteInvoiceController::class, 'cancel'])
            ->middleware('module:quote-requests')
            ->name('quote-invoices.cancel');

        // "Book a call" / "Speak to an advisor" requests submitted from
        // the marketing site -- see CallBookingController's doc comment for
        // the full list of CTAs. assign() is the main write action (pick an
        // advisor + confirm a time); updateStatus() is a quick status-only
        // flip (e.g. marking a booking completed/cancelled).
        Route::get('call-bookings', [CallBookingController::class, 'index'])
            ->middleware('module:call-bookings')
            ->name('call-bookings.index');
        Route::patch('call-bookings/{callBooking}/assign', [CallBookingController::class, 'assign'])
            ->middleware('module:call-bookings')
            ->name('call-bookings.assign');
        Route::patch('call-bookings/{callBooking}', [CallBookingController::class, 'updateStatus'])
            ->middleware('module:call-bookings')
            ->name('call-bookings.update-status');

        // Newsletter signups from the footer's "Get business tips in
        // your inbox" card -- see NewsletterSubscriptionController's doc
        // comment. Read-only over how a row is created; updateStatus()
        // just lets staff unsubscribe/resubscribe an address on request.
        Route::get('newsletter-subscribers', [NewsletterSubscriberController::class, 'index'])
            ->middleware('module:newsletter-subscribers')
            ->name('newsletter-subscribers.index');
        Route::patch('newsletter-subscribers/{newsletterSubscriber}', [NewsletterSubscriberController::class, 'updateStatus'])
            ->middleware('module:newsletter-subscribers')
            ->name('newsletter-subscribers.update-status');

        // General enquiries submitted from the "Tell us about your
        // business" form on /contacts -- see BusinessEnquiryController's
        // doc comment. Read-only over how a row is created; updateStatus()
        // is the same follow-up tracking staff already get on
        // quote-requests.
        Route::get('business-enquiries', [BusinessEnquiryController::class, 'index'])
            ->middleware('module:business-enquiries')
            ->name('business-enquiries.index');
        Route::patch('business-enquiries/{businessEnquiry}', [BusinessEnquiryController::class, 'updateStatus'])
            ->middleware('module:business-enquiries')
            ->name('business-enquiries.update-status');

        // Hosting service management — same centralized ServiceOrder
        // pattern as branding-orders (see Admin\HostingServiceController's
        // doc comment): no dedicated table, this is ServiceOrder scoped
        // to the hosting Service rows. Sits under the same nav section as
        // domain-name-searches (see mock-data.jsx's ADMIN_SIDE_NAV_ITEMS)
        // since a hosting order is placed right alongside a domain check
        // in the order wizard, but it's its own module gate.
        Route::resource('hosting-services', HostingServiceController::class)
            ->parameters(['hosting-services' => 'hostingService'])
            ->only(['index', 'store', 'update', 'destroy'])
            ->middleware('module:hosting-services');
        Route::patch('hosting-services/{hostingService}/renew', [HostingServiceController::class, 'renew'])
            ->middleware('module:hosting-services')
            ->name('hosting-services.renew');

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

        // Staff replies in the comment threads a client started on an
        // order's documents/answers (Client\OrderCommentController).
        Route::post('service-orders/{serviceOrder}/comments', [OrderCommentController::class, 'store'])
            ->middleware('module:service-orders')
            ->name('service-orders.comments.store');
        Route::post('service-orders/{serviceOrder}/discussion', [CaseDiscussionController::class, 'storeForOrderAsStaff'])
            ->middleware('module:service-orders')
            ->name('service-orders.discussion.store');
        Route::post('service-orders/{serviceOrder}/document-requests', [DocumentRequestController::class, 'storeForOrder'])
            ->middleware('module:service-orders')
            ->name('service-orders.document-requests.store');
        Route::delete('service-orders/{serviceOrder}/document-requests/{documentRequest}', [DocumentRequestController::class, 'destroyForOrder'])
            ->middleware('module:service-orders')
            ->name('service-orders.document-requests.destroy');
        Route::post('engagements/{engagement}/comments', [OrderCommentController::class, 'storeForEngagement'])
            ->middleware('module:engagements')
            ->name('engagements.comments.store');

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
        // Edit the scope / due date of an existing assignment.
        Route::patch('job-assignments/{jobAssignment}', [JobAssignmentController::class, 'update'])
            ->middleware('role:admin,staff')
            ->name('job-assignments.update');
        Route::patch('job-assignments/{jobAssignment}/status', [JobAssignmentController::class, 'updateStatus'])
            ->middleware('role:admin,staff')
            ->name('job-assignments.update-status');
        // Admin review of a vendor's submitted invoice (line-item quote)
        // — approve locks it in and counts it toward that vendor's
        // disbursement total; return sends it back with feedback for
        // the vendor to fix and resubmit. Surfaced from the service
        // order show page (admin/service-orders/Show.tsx).
        Route::patch('job-assignments/{jobAssignment}/quote/approve', [JobAssignmentController::class, 'approveQuote'])
            ->middleware('role:admin,staff')
            ->name('job-assignments.quote.approve');
        Route::patch('job-assignments/{jobAssignment}/quote/return', [JobAssignmentController::class, 'returnQuote'])
            ->middleware('role:admin,staff')
            ->name('job-assignments.quote.return');

        // Paying a vendor for an APPROVED invoice, plus the payment
        // certificate/receipt the vendor confirms. Recorded from the
        // vendor page (admin/vendors/Show.tsx); the vendor sees and
        // confirms it on their own job detail page
        // (admin/dashboards/vendor-job-show.tsx). Part-payments are
        // allowed, so this is a POST per payment rather than an update
        // of a single field on the assignment.
        Route::post('job-assignments/{jobAssignment}/payments', [VendorPaymentController::class, 'store'])
            ->middleware('role:admin,staff')
            ->name('vendor-payments.store');
        Route::post('vendor-payments/{vendorPayment}/receipt', [VendorPaymentController::class, 'update'])
            ->middleware('role:admin,staff')
            ->name('vendor-payments.receipt.store');
        Route::delete('vendor-payments/{vendorPayment}', [VendorPaymentController::class, 'destroy'])
            ->middleware('role:admin,staff')
            ->name('vendor-payments.destroy');
        // Deliberately no role middleware — this one route is shared by
        // admin/staff and the vendor the payment belongs to. The
        // controller does the check itself (see receipt()); a role
        // filter here would have to name both sides and still couldn't
        // stop one vendor fetching another's receipt.
        Route::get('vendor-payments/{vendorPayment}/receipt', [VendorPaymentController::class, 'receipt'])
            ->name('vendor-payments.receipt');
        // Vendor's own acknowledgement that the money landed (or
        // didn't). role:vendor only — ownership is re-checked in the
        // controller, same as the my-jobs routes below.
        Route::patch('vendor-payments/{vendorPayment}/confirm', [VendorPaymentController::class, 'confirm'])
            ->middleware('role:vendor')
            ->name('vendor-payments.confirm');
        Route::patch('vendor-payments/{vendorPayment}/dispute', [VendorPaymentController::class, 'dispute'])
            ->middleware('role:vendor')
            ->name('vendor-payments.dispute');

        // Vendor's own view of assigned jobs + progress recording.
        // Deliberately role:vendor ONLY — unlike the shared vendor
        // dashboard above (role:vendor,agent), agents don't get this;
        // it's the vendor's own work queue, not a shared landing page.
        Route::get('my-jobs', [VendorJobController::class, 'index'])
            ->middleware('role:vendor')
            ->name('vendor.jobs.index');
        // Vendor's own payments overview — every invoice balance and
        // disbursement across all their jobs. Role:vendor ONLY, same as
        // My Jobs; confirm/dispute/receipt keep using the vendor-payments
        // routes below (they re-check ownership themselves).
        Route::get('my-payments', [VendorEarningsController::class, 'index'])
            ->middleware('role:vendor')
            ->name('vendor.payments.index');
        Route::get('my-jobs/{jobAssignment}', [VendorJobController::class, 'show'])
            ->middleware('role:vendor')
            ->name('vendor.jobs.show');
        // Accept or decline a new assignment (scope + timeline) — step 5
        // of the onboarding workflow. Work can't start until accepted.
        Route::patch('my-jobs/{jobAssignment}/respond', [VendorJobController::class, 'respond'])
            ->middleware('role:vendor')
            ->name('vendor.jobs.respond');
        Route::patch('my-jobs/{jobAssignment}/progress', [VendorJobController::class, 'updateProgress'])
            ->middleware('role:vendor')
            ->name('vendor.jobs.update-progress');
        Route::post('my-jobs/{jobAssignment}/files', [VendorJobController::class, 'uploadFile'])
            ->middleware('role:vendor')
            ->name('vendor.jobs.files.store');
        Route::get('my-jobs/{jobAssignment}/files/{file}', [VendorJobController::class, 'downloadFile'])
            ->middleware('role:vendor')
            ->name('vendor.jobs.files.show');
        Route::post('my-jobs/{jobAssignment}/reports', [VendorJobController::class, 'submitReport'])
            ->middleware('role:vendor')
            ->name('vendor.jobs.reports.store');
        Route::patch('my-jobs/{jobAssignment}/quote', [VendorJobController::class, 'submitQuote'])
            ->middleware('role:vendor')
            ->name('vendor.jobs.quote');
        // Read-only view of a document the CLIENT uploaded against this
        // exact job — deliberately not routed through module:documents
        // (vendor no longer has that module at all); ownership + same-
        // record checks live in the controller itself.
        Route::get('my-jobs/{jobAssignment}/client-documents/{document}', [VendorJobController::class, 'previewClientDocument'])
            ->middleware('role:vendor')
            ->name('vendor.jobs.client-documents.show');

        // Advisor's own view of assigned cases + case-resolution tools —
        // the direct mirror of My Jobs above. Deliberately role:agent
        // ONLY: an advisor never browses/self-assigns a case, they only
        // ever work cases admin put in their queue (see
        // ClientController::assignAdvisor / EngagementController::
        // assignAdvisor, both admin-only and gated on verification).
        Route::get('my-cases', [AdvisorCaseController::class, 'index'])
            ->middleware('role:agent')
            ->name('advisor.cases.index');
        Route::get('my-cases/{engagement}', [AdvisorCaseController::class, 'show'])
            ->middleware('role:agent')
            ->name('advisor.cases.show');
        // Standalone service orders assigned straight to the advisor (no
        // engagement) — the single-order equivalent of the routes above.
        Route::get('my-cases/orders/{serviceOrder}', [AdvisorCaseController::class, 'showOrder'])
            ->middleware('role:agent')
            ->name('advisor.cases.orders.show');
        Route::patch('my-cases/orders/{serviceOrder}', [AdvisorCaseController::class, 'updateOrder'])
            ->middleware('role:agent')
            ->name('advisor.cases.orders.update');
        Route::patch('my-cases/orders/{serviceOrder}/resolve', [AdvisorCaseController::class, 'resolveOrder'])
            ->middleware('role:agent')
            ->name('advisor.cases.orders.resolve');
        Route::patch('my-cases/{engagement}/service-orders/{serviceOrder}', [AdvisorCaseController::class, 'updateServiceOrder'])
            ->middleware('role:agent')
            ->name('advisor.cases.service-orders.update');
        Route::patch('my-cases/{engagement}/resolve', [AdvisorCaseController::class, 'resolve'])
            ->middleware('role:agent')
            ->name('advisor.cases.resolve');
        Route::post('my-cases/{engagement}/notes', [AdvisorCaseController::class, 'addNote'])
            ->middleware('role:agent')
            ->name('advisor.cases.notes.store');
        Route::patch('my-cases/documents/{document}/approve', [AdvisorCaseController::class, 'approveDocument'])
            ->middleware('role:agent')
            ->name('advisor.cases.documents.approve');
        Route::patch('my-cases/documents/{document}/reject', [AdvisorCaseController::class, 'rejectDocument'])
            ->middleware('role:agent')
            ->name('advisor.cases.documents.reject');
        Route::get('my-cases/documents/{document}/preview', [AdvisorCaseController::class, 'previewDocument'])
            ->middleware('role:agent')
            ->name('advisor.cases.documents.preview');
        // Document review beyond approve/reject: reopen, bulk approve, and
        // asking the client for one more document.
        Route::patch('my-cases/documents/{document}/reopen', [AdvisorCaseController::class, 'reopenDocument'])
            ->middleware('role:agent')
            ->name('advisor.cases.documents.reopen');
        Route::patch('my-cases/{engagement}/documents/approve-pending', [AdvisorCaseController::class, 'approvePending'])
            ->middleware('role:agent')
            ->name('advisor.cases.documents.approve-pending');
        Route::patch('my-cases/orders/{serviceOrder}/documents/approve-pending', [AdvisorCaseController::class, 'approvePendingOrder'])
            ->middleware('role:agent')
            ->name('advisor.cases.orders.documents.approve-pending');
        Route::post('my-cases/{engagement}/document-requests', [AdvisorCaseController::class, 'requestDocument'])
            ->middleware('role:agent')
            ->name('advisor.cases.document-requests.store');
        Route::post('my-cases/orders/{serviceOrder}/document-requests', [AdvisorCaseController::class, 'requestDocumentForOrder'])
            ->middleware('role:agent')
            ->name('advisor.cases.orders.document-requests.store');
        Route::delete('my-cases/document-requests/{documentRequest}', [AdvisorCaseController::class, 'cancelDocumentRequest'])
            ->middleware('role:agent')
            ->name('advisor.cases.document-requests.destroy');
        // Internal discussion of a case / standalone order (advisors + admin).
        Route::post('my-cases/{engagement}/discussion', [CaseDiscussionController::class, 'storeForCase'])
            ->middleware('role:agent')
            ->name('advisor.cases.discussion.store');
        Route::post('my-cases/orders/{serviceOrder}/discussion', [CaseDiscussionController::class, 'storeForOrder'])
            ->middleware('role:agent')
            ->name('advisor.cases.orders.discussion.store');
        // Advisor replies in the threads the client started on a filing's
        // answers/documents (and, for the case owner, the case's own).
        Route::post('my-cases/{engagement}/comments', [AdvisorCaseController::class, 'commentOnCase'])
            ->middleware('role:agent')
            ->name('advisor.cases.comments.store');
        Route::post('my-cases/orders/{serviceOrder}/comments', [AdvisorCaseController::class, 'commentOnOrder'])
            ->middleware('role:agent')
            ->name('advisor.cases.orders.comments.store');

        // Advisor's own view of the "Book a call" requests admin assigned
        // to them (see AdvisorCallController). Deliberately role:agent
        // ONLY, like My Cases: /admin/call-bookings is a staff module, so
        // without this the advisor's "call assigned" notification ended
        // in a 403 and there was nowhere to mark a call done.
        Route::get('my-calls', [AdvisorCallController::class, 'index'])
            ->middleware('role:agent')
            ->name('advisor.calls.index');
        Route::patch('my-calls/{callBooking}', [AdvisorCallController::class, 'update'])
            ->middleware('role:agent')
            ->name('advisor.calls.update');

        // Vendor's own profile — business name, contact details,
        // address, phone, CV/certification. Self-service completion
        // instead of admin entering it on their behalf; saving a change
        // to contact_name/email/phone/address or the CV/certification
        // resets verification_status to 'pending' for admin to review
        // at /admin/vendors before this vendor can be assigned work
        // (see JobAssignmentController::store). Deliberately role:vendor
        // ONLY, same reasoning as My Jobs above.
        Route::get('my-profile', [VendorProfileController::class, 'edit'])
            ->middleware('role:vendor')
            ->name('vendor.profile.edit');
        Route::post('my-profile', [VendorProfileController::class, 'update'])
            ->middleware('role:vendor')
            ->name('vendor.profile.update');

        // Step 3 of vendor onboarding: the partnership agreement (service
        // standards, commercial terms, confidentiality). Opens once
        // screening has passed — see VendorAgreementController.
        Route::get('my-agreement', [VendorAgreementController::class, 'show'])
            ->middleware('role:vendor')
            ->name('vendor.agreement.show');
        Route::post('my-agreement', [VendorAgreementController::class, 'accept'])
            ->middleware('role:vendor')
            ->name('vendor.agreement.accept');

        // Advisor's own profile — title, department, location, bio,
        // photo. Self-service completion after admin invites them (see
        // AdvisorController::store), same reasoning as the vendor
        // profile routes above: saving a change to a verification-
        // sensitive field resets verification_status to 'pending' for
        // admin to review at /admin/advisors. Deliberately role:agent
        // ONLY.
        Route::get('my-advisor-profile', [AdvisorProfileController::class, 'edit'])
            ->middleware('role:agent')
            ->name('advisor.profile.edit');
        Route::post('my-advisor-profile', [AdvisorProfileController::class, 'update'])
            ->middleware('role:agent')
            ->name('advisor.profile.update');

        // Vendor <-> admin/staff negotiation chat — lets a vendor and
        // the internal team talk through pricing/scope outside the
        // formal invoice flow (see JobAssignmentController::
        // approveQuote()/returnQuote()). Deliberately role:admin,staff
        // (not agent/vendor) on the inbox side — staff gets the same
        // access as admin here, unlike the client-facing advisor chat
        // below which is agent-only.
        Route::middleware('role:admin,staff')->prefix('vendor-chat')->name('vendor-chat.')->group(function () {
            Route::get('/', [VendorChatController::class, 'index'])->name('index');
            Route::get('{vendor}', [VendorChatController::class, 'show'])->name('show');
            Route::post('{vendor}/messages', [VendorChatController::class, 'store'])->name('messages.store');
        });

       Route::middleware('role:agent,admin')->prefix('advisor-chat')->name('advisor-chat.')->group(function () {
            Route::get('/', [AdvisorChatController::class, 'index'])->name('index');
            Route::get('{client}', [AdvisorChatController::class, 'show'])->name('show');
            Route::post('{client}/messages', [AdvisorChatController::class, 'store'])->name('messages.store');
            Route::post('{client}/close', [AdvisorChatController::class, 'close'])->name('close');
            Route::post('{client}/reopen', [AdvisorChatController::class, 'reopen'])->name('reopen');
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