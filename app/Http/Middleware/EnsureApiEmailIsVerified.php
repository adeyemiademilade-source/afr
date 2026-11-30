<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * The JSON twin of Laravel's `verified` middleware, which redirects to the
 * web verification page. The app gets a machine-readable error it can turn
 * into its "verify your email" screen.
 */
class EnsureApiEmailIsVerified
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user instanceof MustVerifyEmail && ! $user->hasVerifiedEmail()) {
            return response()->json([
                'message' => 'Verify your email address to continue.',
                'code' => 'email_unverified',
            ], 403);
        }

        return $next($request);
    }
}
