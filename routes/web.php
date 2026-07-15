<?php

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
Route::inertia('packages', 'packages')->name('packages');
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
