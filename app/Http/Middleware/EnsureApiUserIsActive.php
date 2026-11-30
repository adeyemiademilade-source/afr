<?php

namespace App\Http\Middleware;

use App\Enums\UserRole;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Applied to every authenticated mobile API route. A token stays valid for
 * weeks, so it is re-checked on each request: an account an admin has since
 * disabled is locked out immediately (and its token revoked), and a token
 * only ever works for the roles the mobile app serves — client and vendor.
 * Advisors, staff and admins use the web back office.
 */
class EnsureApiUserIsActive
{
    public const SUPPORTED_ROLES = [UserRole::Client->value, UserRole::Vendor->value];

    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user === null) {
            return $next($request);
        }

        if ($user->isDisabled()) {
            $user->currentAccessToken()?->delete();

            return response()->json([
                'message' => 'This account has been disabled. Contact an administrator.',
                'code' => 'account_disabled',
            ], 403);
        }

        if (! in_array($user->role, self::SUPPORTED_ROLES, true)) {
            return response()->json([
                'message' => 'The mobile app is for clients and vendors. Please use the website.',
                'code' => 'role_not_supported',
            ], 403);
        }

        return $next($request);
    }
}
