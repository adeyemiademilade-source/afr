<?php

use App\Http\Controllers\CacNameSearchController;
use App\Http\Controllers\PackagesPageController;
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

Route::get('packages', [PackagesPageController::class, 'index'])->name('packages');
Route::inertia('team', 'team')->name('team');
Route::inertia('blog', 'blog')->name('blog');
Route::inertia('faqs', 'faqs')->name('faqs');
Route::inertia('admin-mock', 'admin-mock')->name('admin-mock');
Route::inertia('admin-layout', 'admin-layout')->name('admin-layout');
Route::inertia('document-templates', 'document-templates')->name('document-templates');

Route::middleware(['auth', 'verified'])->group(function () {
    Route::inertia('dashboard', 'dashboard')->name('dashboard');
});

Route::middleware(['auth', 'role:admin'])->prefix('admin')
    ->group(
        function () {
            Route::inertia('dashboard', 'admin/dashboard')->name('admin.dashboard');
        }
    );

require __DIR__.'/settings.php';