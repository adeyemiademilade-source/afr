<?php

namespace App\Http\Responses\Concerns;

use Illuminate\Support\Facades\Route;

/**
 * Shared by LoginResponse and InlineAwareRegisterResponse so a freshly
 * registered user lands on the same role-appropriate dashboard a
 * returning user would get on login, instead of registration falling
 * back to Fortify's generic default redirect.
 */
trait RedirectsToRoleDashboard
{
    /**
     * Handles the in-modal auth flow's redirect (RegisterModal in
     * business-registration.tsx, X-Inline-Auth header). Returns null if
     * this isn't an inline-auth request, so the caller falls through to
     * the normal role-based dashboard redirect.
     *
     * Prefers the frontend's explicit `redirect_to` field over
     * redirect()->back() — back() depends on Laravel's session-tracked
     * "previous URL", which reflects the last GET page load in that
     * session and can be stale (e.g. an admin page visited earlier in
     * the same browser session), sending a freshly-registered low-
     * privilege user to a route they can't access and producing a false
     * 403 instead of returning them to the page they actually signed up
     * from.
     *
     * Deliberately doesn't tag this redirect with verification status —
     * `redirect_to` re-visits a real route, which re-fetches that page's
     * Inertia props (including auth.user) fresh regardless of whether
     * the browser does a hard reload or Inertia follows the redirect
     * client-side. A consumer that cares whether the user is verified
     * (OrderModal) reads auth.user.email_verified_at directly off those
     * fresh props instead of trusting anything baked into this URL.
     */
    protected function inlineAuthRedirect($request)
    {
        if ($request->header('X-Inline-Auth') !== 'true') {
            return null;
        }

        $redirectTo = $request->input('redirect_to');

        if ($this->isSafeLocalPath($redirectTo)) {
            return redirect()->to($redirectTo);
        }

        return redirect()->back();
    }

    /**
     * Must be a same-site relative path — rejects absolute/external URLs
     * (http://..., https://...) and protocol-relative ones (//evil.com,
     * which browsers treat as external despite looking like a path) to
     * prevent this from being usable as an open redirect.
     */
    protected function isSafeLocalPath(?string $path): bool
    {
        // Browsers treat a backslash as a slash and silently drop tabs and
        // newlines inside a URL, so "/\\evil.com" and "/<tab>/evil.com" both
        // become "//evil.com". Only a plain absolute path is accepted.
        return is_string($path)
            && $path !== ''
            && ! str_contains($path, '://')
            && preg_match('#^/(?![/\\\\])[^\x00-\x1f\x7f\\\\]*$#', $path) === 1;
    }

    protected function dashboardRouteFor($user): string
    {
        // Confirmed against routes/admin.php and routes/client.php:
        //   - admin.php's group has ->name('admin.'), prefixing staff/
        //     agent/vendor's own ->name('staff.dashboard') etc. into
        //     "admin.staff.dashboard" and so on.
        //   - client.php's group has ->name('portal.') with NO further
        //     'admin.' prefix (it's a separate top-level file), so the
        //     client dashboard route is just "portal.dashboard".
        $dashboardRouteByRole = [
            'admin' => 'admin.dashboard',
            'staff' => 'admin.staff.dashboard',
            'agent' => 'admin.advisor.dashboard',
            'vendor' => 'admin.vendor.dashboard',
            'client' => 'portal.dashboard',
        ];

        $routeName = $dashboardRouteByRole[$user->role] ?? null;

        // Falls back to the generic 'dashboard' route if the role has no
        // mapped route above, OR if the mapped route name doesn't
        // actually exist (e.g. routes not yet registered) — prevents a
        // RouteNotFoundException instead of silently sending someone to
        // the wrong place.
        if ($routeName && Route::has($routeName)) {
            return $routeName;
        }

        return 'dashboard';
    }
}