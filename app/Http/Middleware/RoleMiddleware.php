<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;
use Illuminate\Support\Facades\Auth;

class RoleMiddleware
{
    /**
     * Handle an incoming request.
     *
     * @param  Closure(Request): (Response)  $next
     * @param  string  ...$roles  One or more roles from 'role:a,b,c' —
     *   Laravel splits that on commas and passes each as its own argument,
     *   so this MUST be variadic. The previous single `string $role`
     *   signature silently discarded every role after the first, meaning
     *   'role:admin,staff,agent,vendor' only ever actually checked for
     *   'admin' — every staff/agent/vendor login was failing this check.
     */
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();

        if (!Auth::check() || !$user || !collect($roles)->contains(fn (string $role) => $user->hasRole($role))) {
            abort(403, 'Unauthorized action.');
        }

        return $next($request);
    }
}