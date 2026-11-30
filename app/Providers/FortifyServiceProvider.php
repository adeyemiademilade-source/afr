<?php

namespace App\Providers;

use App\Actions\Fortify\CreateNewUser;
use App\Actions\Fortify\ResetUserPassword;
use App\Models\User;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Laravel\Fortify\Features;
use Laravel\Fortify\Fortify;

use App\Http\Responses\LoginResponse;
use App\Support\AuthPageContent;
use App\Http\Responses\Concerns\RedirectsToRoleDashboard;
use App\Http\Responses\InlineAwareRegisterResponse;
use Laravel\Fortify\Contracts\LoginResponse as LoginResponseContract;
use Laravel\Fortify\Contracts\RegisterResponse as RegisterResponseContract;

class FortifyServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->configureActions();
        $this->configureViews();
        $this->configureRateLimiting();

        // Register custom login response
        $this->app->singleton(LoginResponseContract::class, LoginResponse::class);

        // Register custom register response — same role-dashboard +
        // inline-auth handling as LoginResponse (see RedirectsToRoleDashboard).
        // Without this binding, registration silently falls back to
        // Fortify's default response and skips the inline-auth/resume flow.
        $this->app->singleton(RegisterResponseContract::class, InlineAwareRegisterResponse::class);
    }

    /**
     * Configure Fortify actions.
     */
    private function configureActions(): void
    {
        Fortify::resetUserPasswordsUsing(ResetUserPassword::class);
        Fortify::createUsersUsing(CreateNewUser::class);

        // Replicates Fortify's default email/password check, but also
        // blocks disabled accounts with a specific message instead of the
        // generic "these credentials do not match" — see
        // UserController::toggleStatus() for where disabled_at is set.
        Fortify::authenticateUsing(function (Request $request) {
            $user = User::where(Fortify::username(), $request->{Fortify::username()})->first();

            if (! $user || ! Hash::check($request->password, $user->password)) {
                return null;
            }

            if ($user->isDisabled()) {
                throw ValidationException::withMessages([
                    Fortify::username() => 'This account has been disabled. Contact an administrator.',
                ]);
            }

            return $user;
        });
    }

    /**
     * Configure Fortify views.
     */
    private function configureViews(): void
    {
        // Login/register copy is admin-editable (Admin > Website Pages >
        // "Log in" / "Register"); AuthPageContent overlays the edited
        // sections on built-in defaults so the pages always render.
        Fortify::loginView(fn (Request $request) => Inertia::render('auth/login', array_merge(
            AuthPageContent::props('login'),
            [
                'canResetPassword' => Features::enabled(Features::resetPasswords()),
                'canRegister' => Features::enabled(Features::registration()),
                'status' => $request->session()->get('status'),
            ],
        )));

        Fortify::resetPasswordView(fn (Request $request) => Inertia::render('auth/reset-password', array_merge(
            AuthPageContent::props('reset-password'),
            [
                'email' => $request->email,
                'token' => $request->route('token'),
            ],
        )));

        Fortify::requestPasswordResetLinkView(fn (Request $request) => Inertia::render('auth/forgot-password', array_merge(
            AuthPageContent::props('forgot-password'),
            ['status' => $request->session()->get('status')],
        )));

        Fortify::verifyEmailView(fn (Request $request) => Inertia::render('auth/verify-email', array_merge(
            AuthPageContent::props('verify-email'),
            [
                'status' => $request->session()->get('status'),
                // Shown on the page so people can see which inbox to check…
                'email' => $request->user()?->email,
                // …and where to send them once verification is detected
                // (the page polls /email/verification-status, like the
                // register modal does).
                'redirectUrl' => $request->user()
                    ? route((new class {
                        use RedirectsToRoleDashboard;

                        public function routeFor($user): string
                        {
                            return $this->dashboardRouteFor($user);
                        }
                    })->routeFor($request->user()))
                    : url('/'),
            ],
        )));

        Fortify::registerView(fn () => Inertia::render('auth/register', AuthPageContent::props('register')));

        Fortify::twoFactorChallengeView(fn () => Inertia::render('auth/two-factor-challenge', AuthPageContent::props('two-factor-challenge')));

        Fortify::confirmPasswordView(fn () => Inertia::render('auth/confirm-password', AuthPageContent::props('confirm-password')));
    }

    /**
     * Configure rate limiting.
     */
    private function configureRateLimiting(): void
    {
        RateLimiter::for('two-factor', function (Request $request) {
            return Limit::perMinute(5)->by($request->session()->get('login.id'));
        });

        RateLimiter::for('login', function (Request $request) {
            $throttleKey = Str::transliterate(Str::lower($request->input(Fortify::username())).'|'.$request->ip());

            return Limit::perMinute(5)->by($throttleKey);
        });
    }

    
}