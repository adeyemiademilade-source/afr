<?php

namespace App\Providers;

use Carbon\CarbonImmutable;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Validation\Rules\Password;

class AppServiceProvider extends ServiceProvider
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
        $this->configureDefaults();
        $this->configureRateLimiting();

        // NOTE: do NOT manually register
        // Event::listen(Registered::class, SendEmailVerificationNotification::class)
        // here. Laravel's own EventServiceProvider::configureEmailVerification()
        // already registers it for any app whose User implements MustVerifyEmail,
        // so a second registration makes every signup fire the verification
        // email twice.
    }

    /**
     * Per-client limits for the client portal's write endpoints (see
     * routes/client.php). Keyed by user id, falling back to IP, so one
     * client hammering a button (or a script) can't flood advisors with
     * messages/uploads or spawn piles of orders and payment attempts.
     * Generous enough that normal use never sees a 429.
     */
    protected function configureRateLimiting(): void
    {
        $perUser = fn (int $perMinute) => fn (Request $request) => Limit::perMinute($perMinute)
            ->by($request->user()?->id ?: $request->ip());

        RateLimiter::for('portal-chat', $perUser(20));   // advisor chat messages
        RateLimiter::for('portal-upload', $perUser(20)); // document uploads / replacements
        RateLimiter::for('portal-write', $perUser(30));  // comments, answer edits
        RateLimiter::for('portal-order', $perUser(10));  // checkout, intake, orders, payment attempts
    }

    /**
     * Configure default behaviors for production-ready applications.
     */
    protected function configureDefaults(): void
    {
        Date::use(CarbonImmutable::class);

        DB::prohibitDestructiveCommands(
            app()->isProduction(),
        );

        Password::defaults(fn (): ?Password => app()->isProduction()
            ? Password::min(12)
                ->mixedCase()
                ->letters()
                ->numbers()
                ->symbols()
                ->uncompromised()
            : null,
        );
    }
}