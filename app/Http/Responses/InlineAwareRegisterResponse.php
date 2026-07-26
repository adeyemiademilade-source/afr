<?php

namespace App\Http\Responses;

use App\Http\Responses\Concerns\RedirectsToRoleDashboard;
use Illuminate\Http\Request;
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
 */
class InlineAwareRegisterResponse implements RegisterResponseContract
{
    use RedirectsToRoleDashboard;

    public function toResponse($request)
    {
        return $this->inlineAuthRedirect($request)
            ?? redirect()->route($this->dashboardRouteFor($request->user()));
    }
}