<?php

use App\Http\Controllers\CacNameSearchController;
use App\Http\Controllers\DomainNameSearchController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\PackagesPageController;
use App\Http\Controllers\GuestChatController;
use App\Http\Controllers\Auth\GoogleAuthController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Laravel\Fortify\Features;
use Inertia\Inertia;

Route::inertia('/', 'welcome', [
    'canRegister' => Features::enabled(Features::registration()),
])->name('home');

Route::inertia('about', 'about')->name('about');
Route::inertia('services', 'services')->name('services');
Route::inertia('contacts', 'contacts')->name('contacts');
Route::inertia('business-registration', 'business-registration')->name('business-registration');

// CAC business-name availability check — used by the name-search widget on
// the business-registration flow. Open to guests (no account required to
// check a name); throttled since each hit costs a Prembly API call.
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
Route::inertia('team', 'team')->name('team');
Route::inertia('blog', 'blog')->name('blog');
Route::inertia('faqs', 'faqs')->name('faqs');
Route::inertia('admin-mock', 'admin-mock')->name('admin-mock');
Route::inertia('admin-layout', 'admin-layout')->name('admin-layout');
Route::inertia('document-templates', 'document-templates')->name('document-templates');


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
});

Route::middleware(['auth', 'role:admin'])->prefix('admin')
    ->group(
        function () {
            Route::inertia('dashboard', 'admin/dashboard')->name('admin.dashboard');
        }
    );

Route::prefix('guest-chat')->name('guest-chat.')->group(function () {
    Route::get('availability', [GuestChatController::class, 'availability'])->name('availability');
    Route::post('/', [GuestChatController::class, 'store'])->name('store');
    Route::get('{guestConversation}', [GuestChatController::class, 'show'])->name('show');
    Route::post('{guestConversation}/messages', [GuestChatController::class, 'sendMessage'])->name('messages.store');
});

require __DIR__.'/settings.php';