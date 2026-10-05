<?php

namespace App\Http\Responses;

use App\Http\Responses\Concerns\RedirectsToRoleDashboard;
use App\Support\AuthPageContent;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Laravel\Fortify\Contracts\RegisterResponse as RegisterResponseContract;

/**
 * A freshly registered user is auto-logged-in by CreateNewUser, so this
 * mirrors LoginResponse's role-based redirect via the same shared trait
 * — a new signup should land on the same dashboard a returning user of
 * that role would get, not Fortify's generic default. New public
 * signups default to the 'client' role (see CreateNewUser), so this is
 * what actually sends them to portal.dashboard.
 *
 * The X-Inline-Auth check still comes first: RegisterModal's signup
 * step (business-registration.tsx) sends that header so it returns to
 * the modal instead, advancing to the payment step.
 *
 * Unverified users are NOT redirected anywhere — every role's dashboard
 * route sits behind the 'verified' middleware, so a redirect would just
 * get intercepted and bounced to Fortify's standalone verify-email page,
 * which is exactly the "separate page" flow the register UI no longer
 * wants. Instead this re-renders the same register page directly as the
 * response to the POST, so the browser never navigates away and
 * register.tsx can show the verify-email step as a modal over the
 * still-mounted form. `verifiedRedirectUrl` tells the frontend where to
 * send the user once verification completes (detected via polling).
 */
class InlineAwareRegisterResponse implements RegisterResponseContract
{
    use RedirectsToRoleDashboard;

    public function toResponse($request)
    {
        if ($inline = $this->inlineAuthRedirect($request)) {
            return $inline;
        }

        $user = $request->user();

        if (! $user->hasVerifiedEmail()) {
            // Fortify's controller only resolves ONE level of Responsable —
            // it calls toResponse() on whatever this method returns, but
            // won't recurse if that result is itself another Responsable.
            // Inertia::render(...) returns an Inertia\Response, which IS
            // Responsable but isn't a real Symfony Response yet, so it must
            // be resolved here rather than returned as-is (returning it
            // directly caused a 500 — Symfony's Response::setContent()
            // choking on a non-string, non-Response object as content).
            // Same admin-editable copy as the plain /register view (see
            // FortifyServiceProvider::configureViews) — the page reads
            // page/sections unconditionally, so they must ride along here.
            return Inertia::render('auth/register', array_merge(
                AuthPageContent::props('register'),
                ['verifiedRedirectUrl' => route($this->dashboardRouteFor($user))],
            ))->toResponse($request);
        }

        return redirect()->route($this->dashboardRouteFor($user));
    }
}