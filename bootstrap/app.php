<?php

use App\Enums\UserRole;
use App\Http\Middleware\EnsureApiEmailIsVerified;
use App\Http\Middleware\EnsureApiUserIsActive;
use App\Http\Middleware\EnsureModuleAccess;
use App\Http\Middleware\HandleAppearance;
use App\Http\Middleware\RoleMiddleware;
use App\Http\Middleware\HandleInertiaRequests;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Middleware\AddLinkHeadersForPreloadedAssets;
use Illuminate\Http\Request;
use Illuminate\Routing\Exceptions\InvalidSignatureException;
use Symfony\Component\HttpKernel\Exception\HttpException;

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
        // cac_visitor is only a random id that groups a browser's free name
        // searches — nothing secret — so it is sent and read as-is.
        $middleware->encryptCookies(except: ['appearance', 'sidebar_state', 'cac_visitor']);

        $middleware->web(append: [
            HandleAppearance::class,
            HandleInertiaRequests::class,
            AddLinkHeadersForPreloadedAssets::class,
        ]);

        // Signed URLs (the email-verification link) are checked against the
        // scheme and host the app *sees*. Behind a proxy / CDN that
        // terminates HTTPS (Cloudflare, cPanel's reverse proxy) the app saw
        // http:// while the link was signed as https:// — every link then
        // failed with "Invalid signature". Trusting the proxy's
        // X-Forwarded-* headers restores the real scheme and host.
        $middleware->trustProxies(
            at: '*',
            headers: Request::HEADER_X_FORWARDED_FOR
                | Request::HEADER_X_FORWARDED_HOST
                | Request::HEADER_X_FORWARDED_PORT
                | Request::HEADER_X_FORWARDED_PROTO
        );

        // Route middleware aliases. Keep ALL aliases in this single call:
        // Middleware::alias() replaces the previous list rather than
        // merging, so a second alias() call silently drops the first.
        //
        // The api.* guards are the mobile API guards (see
        // routes/api_v1.php): refuse disabled accounts and roles the app
        // does not serve, and gate features behind a verified email with
        // a JSON error the app can act on.
        $middleware->alias([
            'role' => RoleMiddleware::class,
            'module' => EnsureModuleAccess::class,
            'api.active' => EnsureApiUserIsActive::class,
            'api.verified' => EnsureApiEmailIsVerified::class,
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
        // The mobile API always answers in JSON — errors included — even if
        // an app forgets the Accept header.
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request, \Throwable $e) => $request->is('api/*') || $request->expectsJson()
        );

        // An expired or altered email-verification link used to end on a
        // bare 403 "Invalid signature" page. Send the person to the login
        // page with a plain explanation instead — signing in takes an
        // unverified account to the page that sends a fresh link.
        $exceptions->render(function (InvalidSignatureException $e, Request $request) {
            if ($request->routeIs('verification.link')) {
                return redirect()->route('login')->with(
                    'status',
                    'That verification link has expired or is no longer valid. Log in and we will send you a new one.'
                );
            }

            return null;
        });

        // Any controller-level `abort()` / `abort_if()` (403/404/409/422/
        // etc — deliberate "you can't do that right now" guards, as
        // opposed to unexpected 500s) throws a plain HttpException. Left
        // alone, Inertia has no special handling for that: on an Inertia
        // request it would fail the XHR and either blow up the SPA or
        // (in debug mode) render Laravel's full HTML exception page
        // inside what the user expects to be a JSON/Inertia response —
        // see JobAssignmentController::store()'s vendor-verification
        // guard for the motivating case. Turn it into an ordinary
        // "go back with a flash error" response instead, the same shape
        // every other back()->with(...) flow in this app already uses,
        // so the message shows up as a banner instead of a crash page.
        //
        // Deliberately scoped to Inertia requests only — a non-Inertia
        // request (API client, webhook, etc.) still gets Laravel's normal
        // exception response. And only 4xx: a 5xx means something broke
        // unexpectedly and should still surface as a real error (visible
        // in debug mode / reported normally), not be swallowed into a
        // quiet flash message.
        $exceptions->render(function (HttpException $e, Request $request) {
            if (! $request->header('X-Inertia')) {
                return null;
            }

            $status = $e->getStatusCode();

            if ($status < 400 || $status >= 500) {
                return null;
            }

            $message = $e->getMessage() ?: match ($status) {
                403 => "You don't have permission to do that.",
                404 => 'That could not be found.',
                419 => 'Your session expired — please try again.',
                429 => 'Too many requests — please slow down and try again.',
                default => 'That request could not be completed.',
            };

            return back()->with('error', $message);
        });
    })->create();