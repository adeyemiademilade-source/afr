<?php

namespace App\Providers;

use Carbon\CarbonImmutable;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Mail\Events\MessageSending;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\ServiceProvider;
use App\Support\PasswordPolicy;
use Illuminate\Validation\Rules\Password;
use Symfony\Component\Mime\Email;
use Symfony\Component\Mime\Part\DataPart;
use Symfony\Component\Mime\Part\File;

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

        // Keeps the cached shared catalog (App\Support\SharedCatalog) fresh.
        \App\Support\SharedCatalog::registerInvalidation();

        // When the site is served over HTTPS (APP_URL starts with https://),
        // generate every URL with https — emailed links, signed URLs, assets —
        // even if a proxy hides the original scheme from the request.
        if (str_starts_with((string) config('app.url'), 'https://')) {
            URL::forceScheme('https');
        }

        $this->embedMailLogo();

        // NOTE: do NOT manually register
        // Event::listen(Registered::class, SendEmailVerificationNotification::class)
        // here. Laravel's own EventServiceProvider::configureEmailVerification()
        // already registers it for any app whose User implements MustVerifyEmail,
        // so a second registration makes every signup fire the verification
        // email twice.
    }

    /**
     * Sends the email header logo as an inline (cid:) attachment instead of a
     * remote image. Brevo rewrites remote image URLs through its tracking
     * domain, and when that domain or its copy of the image fails the logo
     * shows as broken. An embedded image has no URL to rewrite or block, and
     * most clients show it without "display images". The Blade header keeps
     * using the URL, so browser previews still work; only the outgoing
     * message is changed here.
     */
    private function embedMailLogo(): void
    {
        Event::listen(function (MessageSending $event): void {
            $message = $event->message;

            if (! $message instanceof Email || ! is_string($html = $message->getHtmlBody())) {
                return;
            }

            $path = collect([
                resource_path('assets/img/mail-logo.jpg'),
                public_path('images/mail-logo.jpg'),
            ])->first(fn ($p) => is_file($p));

            if (! $path) {
                return;
            }

            try {
                $url = config('company.mail.logo_url') ?: route('mail.logo');
            } catch (\Throwable) {
                return;
            }

            $needles = array_unique([$url, htmlspecialchars($url, ENT_QUOTES)]);

            if (! collect($needles)->contains(fn ($n) => str_contains($html, $n))) {
                return;
            }

            $cid = 'mail-logo@dasformation';

            $message->addPart(
                (new DataPart(new File($path), 'logo.jpg', 'image/jpeg'))->setContentId($cid)->asInline()
            );
            $message->html(str_replace($needles, 'cid:'.$cid, $html), $message->getHtmlCharset() ?? 'utf-8');
        });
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

        // Mobile API (routes/api_v1.php). General traffic is per token/user;
        // the unauthenticated entry points are tighter and keyed so one
        // device can't guess passwords for many accounts or spam emails.
        RateLimiter::for('api-v1', $perUser(120));
        RateLimiter::for('api-v1-login', fn (Request $request) => Limit::perMinute(5)
            ->by(Str::lower((string) $request->input('email')).'|'.$request->ip()));
        RateLimiter::for('api-v1-register', fn (Request $request) => Limit::perMinute(10)->by($request->ip()));
        RateLimiter::for('api-v1-password', fn (Request $request) => Limit::perMinute(5)->by($request->ip()));
        RateLimiter::for('api-v1-resend', $perUser(3));
        // Per sign-in challenge; the controller also locks a challenge after 5 wrong codes.
        RateLimiter::for('api-v1-2fa', fn (Request $request) => Limit::perMinute(10)
            ->by($request->input('two_factor_token') ? hash('sha256', (string) $request->input('two_factor_token')) : $request->ip()));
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

        // Strong rule in every environment (previously production only, so
        // local/staging accepted weak passwords). The test suite keeps the
        // framework default because its fixtures use throwaway passwords.
        Password::defaults(fn (): ?Password => app()->runningUnitTests()
            ? null
            : PasswordPolicy::rule(rejectBreached: app()->isProduction()),
        );
    }
}