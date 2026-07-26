<?php

namespace App\Http\Middleware;

use App\Enums\UserRole;
use App\Models\Module;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureModuleAccess
{
    /**
     * Handle an incoming request.
     *
     * Usage: ->middleware('module:clients'). Looks up the 'clients' Module
     * row and checks whether the current user's role is in its roles list.
     * Admin always passes, even if a Module row is missing or misconfigured
     * — see Module::allowsRole().
     */
    public function handle(Request $request, Closure $next, string $moduleKey): Response
    {
        $user = $request->user();

        abort_unless($user, 401);

        if ($user->hasRole(UserRole::Admin->value)) {
            return $next($request);
        }

        $module = Module::allCached()->firstWhere('key', $moduleKey);

        abort_unless(
            $module && $module->allowsRole($user->role),
            403,
            'Your role does not have access to this module.'
        );

        return $next($request);
    }
}
