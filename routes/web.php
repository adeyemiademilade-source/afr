<?php

use App\Http\Controllers\BusinessEnquiryController;
use App\Http\Controllers\CacNameSearchController;
use App\Http\Controllers\CallBookingController;
use App\Http\Controllers\DomainNameSearchController;
use App\Http\Controllers\NewsletterSubscriptionController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\PackageDetailController;
use App\Http\Controllers\PackagesPageController;
use App\Http\Controllers\PageController;
use App\Http\Controllers\QuoteRequestController;
use App\Http\Controllers\ServiceDetailController;
use App\Http\Controllers\VendorRegistrationController;
use App\Http\Controllers\SearchController;
use App\Http\Controllers\GuestChatController;
use App\Http\Controllers\Auth\GoogleAuthController;
use App\Http\Controllers\Auth\VerifyEmailLinkController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Storage;
use Laravel\Fortify\Features;
use Inertia\Inertia;

// Marketing pages — content (hero copy, FAQ lists, team members, blog
// posts, etc.) is admin-managed through the pages module (see
// Admin\PageController / Page::sectionsForRender()) instead of being
// hardcoded in each .tsx file. Adding a brand new marketing page no
// longer needs a route change here — just a new Page row with a
// matching slug — but the routes below stay explicit (rather than a
// single catch-all {slug}) so URLs like /about keep their own name()
// and can't collide with any other route in this file.
Route::get('/', [PageController::class, 'home'])->name('home');

Route::get('about', fn () => app(PageController::class)->show('about'))->name('about');
Route::get('services', fn () => app(PageController::class)->show('services'))->name('services');

// Per-service detail page ("Add to cart" + related services) — see
// service-detail-pages-handover.md. Route-model-bound by slug, so it
// sits under the plain /services listing above without colliding with
// it (different segment count). Every service's own page can be
// reached from the "Services" nav dropdown's price rows.
Route::get('services/{service:slug}', [ServiceDetailController::class, 'show'])->name('services.show');

// Public cart page — the cart itself lives in the session
// (App\Support\SessionCart, shared to every page as the `cart` prop by
// HandleInertiaRequests) and is resolved against the `services` /
// `packages` props also shared globally, so it needs no controller data
// of its own. The endpoints below mutate the session cart for guests
// (resources/js/lib/cart.js calls them). Checkout (turning the cart into
// a real order + payment) is the one step that requires an account —
// see portal.cart.checkout in routes/client.php.
Route::get('cart', fn () => Inertia::render('cart'))->name('cart');
Route::prefix('cart')->name('cart.session.')->group(function () {
    // Cart summary: VAT / card fee / total for a subtotal (display only).
    Route::get('charges', \App\Http\Controllers\CartChargesController::class)->middleware('throttle:60,1')->name('charges');
    Route::get('session', [\App\Http\Controllers\CartSessionController::class, 'show'])->name('show');
    Route::post('services', [\App\Http\Controllers\CartSessionController::class, 'addService'])->name('services.add');
    Route::delete('services/{service}', [\App\Http\Controllers\CartSessionController::class, 'removeService'])->whereNumber('service')->name('services.remove');
    Route::put('package', [\App\Http\Controllers\CartSessionController::class, 'setPackage'])->name('package.set');
    Route::delete('package', [\App\Http\Controllers\CartSessionController::class, 'clearPackage'])->name('package.clear');
    Route::post('import', [\App\Http\Controllers\CartSessionController::class, 'import'])->name('import');
    Route::delete('/', [\App\Http\Controllers\CartSessionController::class, 'clear'])->name('clear');
});
Route::get('contacts', fn () => app(PageController::class)->show('contacts'))->name('contacts');
Route::get('business-registration', fn () => app(PageController::class)->show('business-registration'))->name('business-registration');

// CAC business-name availability check — used by the name-search widget on
// the business-registration flow. Open to guests (no account required to
// check a name); throttled since each hit costs a Prembly API call.
Route::post('currency', [\App\Http\Controllers\CurrencyController::class, 'update'])
    ->middleware('throttle:30,1')
    ->name('currency.update');

Route::post('cac-name-search', [CacNameSearchController::class, 'store'])
    ->middleware('throttle:10,1')
    ->name('cac-name-search.store');

// Domain-availability check — same idea as cac-name-search above: open to
// guests (no account required to check a domain). The domain-search-block
// widget on the welcome page and the order wizard's domain-search step
// both hit this; an account is only required once someone wants to
// actually claim a domain, not to search one.
Route::post('domain-name-search', [DomainNameSearchController::class, 'store'])
    ->middleware('throttle:10,1')
    ->name('domain-name-search.store');

// Extension picker — one base label, checked against every active TLD in
// the DomainTldPrice catalog at once. Higher throttle ceiling than the
// single-domain check above since one submit fans out into several
// provider calls server-side.
Route::post('domain-name-search/extensions', [DomainNameSearchController::class, 'checkExtensions'])
    ->middleware('throttle:5,1')
    ->name('domain-name-search.extensions');

Route::get('packages', [PackagesPageController::class, 'index'])->name('packages');

// Per-package detail page — the welcome page's pricing cards, service
// cards, virtual-address/branding CTAs and domain search, plus the nav's
// "Compare plans" group, all link to /packages/{slug}. Route-model-bound
// by slug (like services/{service:slug} above); sits beside the plain
// /packages listing without colliding with it (different segment count).
Route::get('packages/{package:slug}', [PackageDetailController::class, 'show'])->name('packages.show');

// Custom-quote requests from the Services marketplace section of
// /packages — see QuoteRequestController's doc comment. Open to
// guests, same policy as cac-name-search/domain-name-search above;
// throttled since it's a public POST endpoint with no auth gate.
Route::post('quote-requests', [QuoteRequestController::class, 'store'])
    ->middleware('throttle:10,1')
    ->name('quote-requests.store');

// The invoice staff raise for a quote request — the link in the invoice
// email. Public on purpose: a sender with no account yet has to be able to
// read it before logging in / registering from that page. The 48-character
// token is the only key, so it is throttled like the other public lookups.
// See QuoteInvoiceController's doc comment.
Route::get('invoices/{token}', [\App\Http\Controllers\QuoteInvoiceController::class, 'show'])
    ->where('token', '[A-Za-z0-9]{48}')
    ->middleware('throttle:60,1')
    ->name('quote-invoices.show');

// "Book a call" / "Speak to an advisor" — see CallBookingController's
// doc comment for the full list of CTAs that submit here. Open to
// guests, same policy as quote-requests above.
Route::post('call-bookings', [CallBookingController::class, 'store'])
    ->middleware('throttle:10,1')
    ->name('call-bookings.store');

// Newsletter signup — the footer's "Get business tips in your inbox"
// card, via the reusable <NewsletterSubscribeForm /> component (any
// other page can point the same component here later). Open to
// guests, same throttle policy as call-bookings/quote-requests above.
Route::post('newsletter-subscribers', [NewsletterSubscriptionController::class, 'store'])
    ->middleware('throttle:10,1')
    ->name('newsletter-subscribers.store');

// "Tell us about your business" form on /contacts — see
// BusinessEnquiryController's doc comment. Open to guests, same
// throttle policy as quote-requests/call-bookings/newsletter-subscribers
// above.
Route::post('business-enquiries', [BusinessEnquiryController::class, 'store'])
    ->middleware('throttle:10,1')
    ->name('business-enquiries.store');

// "Become a vendor" — step 1 of the vendor onboarding workflow (see
// VendorRegistrationController's doc comment). Guests only: it creates the
// vendor's login, so a signed-in user has nothing to do here. Throttled
// since it's a public POST that creates an account and stores uploads.
Route::middleware('guest')->group(function () {
    Route::get('become-a-vendor', [VendorRegistrationController::class, 'create'])
        ->name('vendor-register');
    Route::post('become-a-vendor', [VendorRegistrationController::class, 'store'])
        ->middleware('throttle:6,1')
        ->name('vendor-register.store');
});

Route::get('team', fn () => app(PageController::class)->show('team'))->name('team');
Route::get('careers', fn () => app(PageController::class)->show('careers'))->name('careers');
Route::get('press', fn () => app(PageController::class)->show('press'))->name('press');
Route::get('blog', fn () => app(PageController::class)->show('blog'))->name('blog');
Route::get('faqs', fn () => app(PageController::class)->show('faqs'))->name('faqs');
Route::get('knowledge-base', fn () => app(PageController::class)->show('knowledge-base'))->name('knowledge-base');
Route::get('privacy-policy', fn () => app(PageController::class)->show('privacy-policy'))->name('privacy-policy');
Route::get('terms-of-service', fn () => app(PageController::class)->show('terms-of-service'))->name('terms-of-service');
Route::get('cookie-policy', fn () => app(PageController::class)->show('cookie-policy'))->name('cookie-policy');
Route::get('refund-policy', fn () => app(PageController::class)->show('refund-policy'))->name('refund-policy');
Route::inertia('admin-mock', 'admin-mock')->name('admin-mock');
Route::inertia('admin-layout', 'admin-layout')->name('admin-layout');
Route::get('document-templates', fn () => app(PageController::class)->show('document-templates'))->name('document-templates');


// Polled by the verify-email modal on the register page (via plain axios,
// not an Inertia visit) to detect when the user finishes verifying. Guarded
// only by 'auth', not 'verified' — the whole point is checking status for
// users who AREN'T verified yet — and deliberately not under a route an
// Inertia visit would ever hit, since 'guest'-guarded routes like
// /register would redirect an authenticated-but-unverified user away.
Route::middleware('auth')->get('email/verification-status', function (Request $request) {
    return response()->json([
        'verified' => $request->user()->hasVerifiedEmail(),
    ]);
})->name('verification.status');

// Target of the link in the verification email. Deliberately NOT behind
// 'auth' (unlike Fortify's verification.verify): the link must verify the
// account even when opened in a browser with no session. The 'signed'
// middleware + id/hash check in the controller are what protect it.
Route::get('email/verify-link/{id}/{hash}', VerifyEmailLinkController::class)
    ->middleware(['signed', 'throttle:6,1'])
    ->name('verification.link');

// "Continue with Google" — a second front door onto the same Fortify
// login system (see GoogleAuthController's doc comment), so this is
// 'guest'-only the same way Fortify's own /login and /register are:
// nothing for an already-authenticated user to do here.
Route::middleware('guest')->group(function () {
    Route::get('auth/google/redirect', [GoogleAuthController::class, 'redirect'])
        ->name('auth.google.redirect');
    Route::get('auth/google/callback', [GoogleAuthController::class, 'callback'])
        ->name('auth.google.callback');
});

Route::middleware(['auth', 'verified'])->group(function () {
    Route::inertia('dashboard', 'dashboard')->name('dashboard');

    // Notifications — shared across every role (admin/staff/agent/vendor/
    // client all pass through this same 'auth','verified' gate before
    // hitting their own role-specific prefix in admin.php/client.php), so
    // this lives here rather than in either of those files.
    Route::get('notifications', [NotificationController::class, 'page'])
        ->name('notifications.index');
    Route::get('notifications/feed', [NotificationController::class, 'feed'])
        ->name('notifications.feed');
    Route::get('notifications/unread-count', [NotificationController::class, 'unreadCount'])
        ->name('notifications.unread-count');
    Route::post('notifications/{notification}/read', [NotificationController::class, 'markAsRead'])
        ->name('notifications.read');
    Route::post('notifications/read-all', [NotificationController::class, 'markAllAsRead'])
        ->name('notifications.read-all');

    // Global search — backs the "Search clients, engagements, IDs…" box
    // in AppSidebarHeader (mounted for every role via AppSidebarLayout,
    // same reasoning as notifications above). SearchController itself
    // branches per role rather than living behind module: middleware,
    // since client/agent/vendor sit outside that permission system
    // entirely (see SearchController's docblock).
    Route::get('search', [SearchController::class, 'index'])
        ->name('search');
});

Route::prefix('guest-chat')->name('guest-chat.')->group(function () {
    Route::get('availability', [GuestChatController::class, 'availability'])->name('availability');
    Route::post('/', [GuestChatController::class, 'store'])->middleware('throttle:5,1')->name('store');
    Route::get('{guestConversation}', [GuestChatController::class, 'show'])->middleware('throttle:60,1')->name('show');
    Route::post('{guestConversation}/messages', [GuestChatController::class, 'sendMessage'])->middleware('throttle:30,1')->name('messages.store');
});

// Logo shown in the header of every transactional email. Served by the app
// itself (from resources/, which always ships with the code) rather than as
// a static file under public/, so it loads no matter which folder the web
// server uses as its document root or whether APP_URL's host serves static
// files. Mail clients fetch it without cookies; Gmail/Outlook proxy and
// cache it, hence the long Cache-Control.
Route::get('brand/mail-logo.jpg', function () {
    $path = collect([
        resource_path('assets/img/mail-logo.jpg'),
        public_path('images/mail-logo.jpg'),
    ])->first(fn ($p) => is_file($p));

    abort_unless($path, 404);

    return response()->file($path, [
        'Content-Type' => 'image/jpeg',
        'Cache-Control' => 'public, max-age=604800',
    ]);
})->name('mail.logo');

// Fallback for public-disk files (/storage/...) on hosts where the
// public/storage symlink can't be created (common on shared/cPanel
// hosting). When the symlink exists the web server serves the file
// directly and this route is never reached. Storage's local driver
// rejects path traversal, and only the public disk is exposed.
Route::get('storage/{path}', function (string $path) {
    abort_unless(Storage::disk('public')->exists($path), 404);

    return Storage::disk('public')->response($path, null, [
        'Cache-Control' => 'public, max-age=86400',
    ]);
})->where('path', '.*')->name('storage.fallback');

require __DIR__.'/settings.php';