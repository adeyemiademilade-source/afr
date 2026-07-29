<?php

use App\Enums\UserRole;
use App\Http\Middleware\EnsureModuleAccess;
use App\Http\Middleware\HandleAppearance;
use App\Http\Middleware\RoleMiddleware;
use App\Http\Middleware\HandleInertiaRequests;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Middleware\AddLinkHeadersForPreloadedAssets;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        channels: __DIR__.'/../routes/channels.php',
        health: '/up',
        then: function () {
            Route::middleware('web')->group(base_path('routes/admin.php'));
            Route::middleware('web')->group(base_path('routes/client.php'));
            Route::middleware('web')->group(base_path('routes/webhooks.php'));
            Route::middleware('web')->group(base_path('routes/guest-chat.php'));
        },
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->encryptCookies(except: ['appearance', 'sidebar_state']);

        $middleware->web(append: [
            HandleAppearance::class,
            HandleInertiaRequests::class,
            AddLinkHeadersForPreloadedAssets::class,
        ]);

        $middleware->alias([
            'role' => RoleMiddleware::class,
            'module' => EnsureModuleAccess::class,
        ]);

        $middleware->validateCsrfTokens(except: [
            'webhooks/paystack',
        ]);

        $middleware->redirectTo(
            guests: '/login',
            users: function ($request) {
                $user = $request->user();

                if ($user?->hasRole(UserRole::Client->value)) {
                    return route('portal.dashboard');
                }

                if ($user?->hasRole(UserRole::Admin->value)) {
                    return route('admin.dashboard');
                }

                if ($user?->hasRole(UserRole::Staff->value)) {
                    return route('admin.staff.dashboard');
                }

                if ($user?->hasRole(UserRole::Agent->value)) {
                    return route('admin.advisor.dashboard');
                }

                if ($user?->hasRole(UserRole::Vendor->value)) {
                    return route('admin.vendor.dashboard');
                }

                return route('dashboard');
            }
        );
        
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        //
    })->create();
