<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Http\Responses\Concerns\RedirectsToRoleDashboard;
use App\Models\User;
use Illuminate\Auth\Events\Verified;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

/**
 * Handles the link in the verification email.
 *
 * Fortify's own /email/verify/{id}/{hash} route sits behind 'auth', so
 * opening the link in a browser/device with no session (the common case:
 * the email is opened on a phone, or in a fresh browser) bounced the user
 * to the login page and never verified them. This route is only guarded
 * by the 'signed' middleware (the URL is tamper-proof and expires) plus
 * the id/hash check below, so clicking the link verifies the account
 * straight away, whether or not the visitor is logged in.
 *
 * Deliberately does NOT sign anyone in: the email goes to whoever owns the
 * address, but the account (and its password) may have been created by
 * someone else, so an emailed link must never log a visitor into it. A
 * visitor who is already signed in as this user continues to their
 * dashboard; the register page's verify modal, which polls for
 * verification, moves the original tab on by itself; everyone else is sent
 * to log in with the account's own password.
 */
class VerifyEmailLinkController extends Controller
{
    use RedirectsToRoleDashboard;

    public function __invoke(Request $request, string $id, string $hash): RedirectResponse
    {
        $user = User::find($id);

        abort_unless(
            $user && hash_equals(sha1($user->getEmailForVerification()), $hash),
            403,
            'This verification link is invalid.'
        );

        if (! $user->hasVerifiedEmail() && $user->markEmailAsVerified()) {
            event(new Verified($user));
        }

        $current = $request->user();

        if ($current && $current->getKey() === $user->getKey() && ! $user->isDisabled()) {
            return redirect()
                ->route($this->dashboardRouteFor($user))
                ->with('status', 'Your email has been verified.');
        }

        // A different account is signed in on this browser: drop that
        // session so the login page below is reachable.
        if ($current) {
            Auth::guard('web')->logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }

        return redirect()->route('login')->with(
            'status',
            $user->isDisabled()
                ? 'Your email is verified, but this account has been disabled. Contact an administrator.'
                : 'Your email has been verified. Please log in to continue.'
        );
    }
}
