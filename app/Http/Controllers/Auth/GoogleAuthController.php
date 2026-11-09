<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Http\Responses\Concerns\RedirectsToRoleDashboard;
use App\Models\Client;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Laravel\Socialite\Facades\Socialite;
use Laravel\Socialite\Two\InvalidStateException;

/**
 * "Continue with Google" — an alternative front door to the same
 * email/password login system Fortify runs (LoginResponse,
 * CreateNewUser), not a separate account system. A Google sign-in either
 * links to an existing account (matched by email) or creates a new
 * 'client' account the same shape CreateNewUser produces, so everything
 * downstream (routes/client.php's Client relation, role-based dashboard
 * redirect, disabled-account check) keeps working unmodified regardless
 * of which door someone came through.
 *
 * Session-based redirect_to (not a form field, since an OAuth round trip
 * to Google and back can't carry one) — same "resume where the modal
 * left off" need as OrderModal/RegisterModal's X-Inline-Auth flow, just
 * plumbed through the session instead of a POST body because a plain
 * GET redirect is all a "Continue with Google" button can do.
 */
class GoogleAuthController extends Controller
{
    use RedirectsToRoleDashboard;

    private const SESSION_REDIRECT_KEY = 'google_oauth_redirect_to';

    public function redirect(Request $request): RedirectResponse
    {
        $redirectTo = $request->query('redirect_to');

        if ($this->isSafeLocalPath($redirectTo)) {
            $request->session()->put(self::SESSION_REDIRECT_KEY, $redirectTo);
        } else {
            $request->session()->forget(self::SESSION_REDIRECT_KEY);
        }

        return Socialite::driver('google')->redirect();
    }

    public function callback(Request $request): RedirectResponse
    {
        try {
            $googleUser = Socialite::driver('google')->user();
        } catch (InvalidStateException) {
            // The round trip to Google took long enough for the session's
            // CSRF state token to expire/mismatch, or the person opened
            // the callback URL directly — either way there's no valid
            // OAuth session to complete. Bounce back to login rather than
            // a raw 500.
            return redirect()->route('login')
                ->with('status', 'That Google sign-in link expired — please try again.');
        } catch (\Throwable) {
            return redirect()->route('login')
                ->with('status', 'Something went wrong signing in with Google. Please try again, or use your email and password.');
        }

        $email = $googleUser->getEmail();
        $raw = is_array($googleUser->user ?? null) ? $googleUser->user : [];
        $emailVerifiedByGoogle = filter_var(
            $raw['email_verified'] ?? $raw['verified_email'] ?? false,
            FILTER_VALIDATE_BOOLEAN
        );

        $user = User::where('google_id', $googleUser->getId())->first();

        if (! $user) {
            // Linking or creating an account trusts the email Google hands
            // back, so Google must say it has verified that address.
            if (! $email || ! $emailVerifiedByGoogle) {
                return redirect()->route('login')
                    ->with('status', 'Your Google email address is not verified, so we could not sign you in with it. Please use your email and password instead.');
            }

            // Not linked yet — but if the Google email already matches an
            // existing email/password account, link this Google id to it
            // instead of creating a duplicate account.
            $user = User::where('email', $email)->first();

            if ($user) {
                // Pre-hijack guard: an account that never verified its email
                // may have been registered by someone who does not own the
                // address, and so knows its password. Google has now proven
                // the real owner, so cut off whoever set that password.
                if (! $user->hasVerifiedEmail()) {
                    $this->revokeUnverifiedCredentials($user);
                }

                $user->forceFill(['google_id' => $googleUser->getId()])->save();
            }
        }

        if (! $user) {
            $user = DB::transaction(function () use ($googleUser, $email) {
                $newUser = User::create([
                    'name' => $googleUser->getName() ?: $googleUser->getNickname() ?: 'Google User',
                    'email' => $email,
                    'google_id' => $googleUser->getId(),
                    // No password was ever set — a random hash, same as
                    // any other account, just one nobody knows and this
                    // user will never need: they'll always come back
                    // through this controller, not Fortify's password
                    // check. Leaves the door open to "set a password"
                    // later via the normal forgot-password flow if they
                    // ever want a non-Google way in.
                    'password' => Hash::make(Str::random(40)),
                    'role' => 'client',
                ]);

                // Google has already verified this address — no reason to
                // make them click a second verification link email/
                // password signups need. NOT passed through create()
                // above: email_verified_at isn't in User's #[Fillable(...)]
                // list, so a mass-assigned value there is silently
                // discarded rather than throwing — it has to be set via
                // forceFill(), the same way the existing-account branch
                // below already does it.
                $newUser->forceFill(['email_verified_at' => now()])->save();

                // Mirrors CreateNewUser: every client-side module
                // controller assumes $request->user()->client exists.
                Client::linkOrCreateForUser($newUser);

                return $newUser;
            });
        } elseif (! $user->hasVerifiedEmail()) {
            // An existing email/password account that hadn't verified
            // yet — Google re-confirms the same address, so there's no
            // reason to keep gating them behind the verified middleware.
            $user->forceFill(['email_verified_at' => now()])->save();
        }

        if ($user->isDisabled()) {
            return redirect()->route('login')
                ->with('status', 'This account has been disabled. Contact an administrator.');
        }

        // Never let Google sign-in step around a second factor: hand the
        // person to Fortify's own two-factor challenge instead.
        if ($user->two_factor_confirmed_at !== null) {
            $request->session()->put([
                'login.id' => $user->getKey(),
                'login.remember' => false,
            ]);

            return redirect()->route('two-factor.login');
        }

        Auth::login($user, remember: true);
        $request->session()->regenerate();

        $redirectTo = $request->session()->pull(self::SESSION_REDIRECT_KEY);

        if ($this->isSafeLocalPath($redirectTo)) {
            return redirect()->to($redirectTo);
        }

        return redirect()->route($this->dashboardRouteFor($user));
    }

    /**
     * Invalidates the password and every session of an account whose email
     * was never verified, before a Google sign-in claims it.
     */
    private function revokeUnverifiedCredentials(User $user): void
    {
        $user->forceFill([
            'password' => Hash::make(Str::random(40)),
            'remember_token' => Str::random(60),
        ])->save();

        if (config('session.driver') === 'database') {
            DB::table(config('session.table', 'sessions'))
                ->where('user_id', $user->getKey())
                ->delete();
        }
    }
}
