<?php

namespace App\Http\Controllers\Api\V1\Auth;

use App\Actions\Fortify\CreateNewUser;
use App\Http\Controllers\Api\V1\Concerns\RespondsToApi;
use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Auth\Events\Registered;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Laravel\Fortify\Contracts\TwoFactorAuthenticationProvider;
use Laravel\Fortify\Fortify;

/**
 * Mobile sign-in. Mirrors the web rules (Fortify) but answers with a Sanctum
 * device token instead of a session cookie:
 *
 *   POST /api/v1/auth/register              new client account (+ verification email)
 *   POST /api/v1/auth/login                 email + password -> token, or a two-factor challenge
 *   POST /api/v1/auth/two-factor-challenge  authenticator code / recovery code -> token
 *   POST /api/v1/auth/logout                revoke this device's token
 *   POST /api/v1/auth/logout-all            revoke every device's token
 *
 * Every sign-in names its device (`device_name`) so a person can see and
 * revoke devices later (SessionController).
 */
class AuthController extends Controller
{
    use RespondsToApi;

    private const CHALLENGE_TTL_MINUTES = 5;

    private const CHALLENGE_MAX_ATTEMPTS = 5;

    /**
     * Public sign-up is for clients only, same as the website
     * (CreateNewUser). Vendors apply through the vendor application, then
     * sign in here once an account exists.
     */
    public function register(Request $request, CreateNewUser $creator): JsonResponse
    {
        $request->validate(['device_name' => ['required', 'string', 'max:100']]);

        $user = $creator->create($request->only(['name', 'email', 'phone', 'password', 'password_confirmation', 'terms']));

        // Sends the verification email, exactly like web sign-up. The app
        // then shows its "check your email" screen (see EmailVerificationController).
        event(new Registered($user));

        return $this->tokenResponse($user, $request->string('device_name')->toString(), 201);
    }

    public function login(Request $request): JsonResponse
    {
        $request->validate([
            'email' => ['required', 'string', 'email'],
            'password' => ['required', 'string'],
            'device_name' => ['required', 'string', 'max:100'],
        ]);

        $user = User::where('email', $request->string('email')->toString())->first();

        if (! $user || ! Hash::check($request->string('password')->toString(), $user->password)) {
            throw ValidationException::withMessages(['email' => 'These credentials do not match our records.']);
        }

        $this->ensureMobileAccount($user);

        $deviceName = $request->string('device_name')->toString();

        // Two-factor is on: hand back a short-lived challenge instead of a
        // token. The app collects the authenticator code and completes it
        // at /auth/two-factor-challenge.
        if ($user->two_factor_secret && $user->two_factor_confirmed_at) {
            $challenge = Str::random(64);

            Cache::put($this->challengeKey($challenge), [
                'user_id' => $user->id,
                'device_name' => $deviceName,
                'attempts' => 0,
            ], now()->addMinutes(self::CHALLENGE_TTL_MINUTES));

            return response()->json([
                'data' => [
                    'two_factor_required' => true,
                    'two_factor_token' => $challenge,
                ],
            ]);
        }

        return $this->tokenResponse($user, $deviceName);
    }

    public function twoFactorChallenge(Request $request): JsonResponse
    {
        $request->validate([
            'two_factor_token' => ['required', 'string'],
            'code' => ['nullable', 'string', 'required_without:recovery_code'],
            'recovery_code' => ['nullable', 'string', 'required_without:code'],
        ]);

        $key = $this->challengeKey($request->string('two_factor_token')->toString());
        $challenge = Cache::get($key);

        if (! $challenge) {
            $this->fail(422, 'two_factor_token_invalid', 'This sign-in has expired. Please log in again.');
        }

        $user = User::find($challenge['user_id']);

        if (! $user || ! $user->two_factor_secret) {
            Cache::forget($key);
            $this->fail(422, 'two_factor_token_invalid', 'This sign-in has expired. Please log in again.');
        }

        $this->ensureMobileAccount($user);

        if (! $this->challengePassed($request, $user)) {
            $challenge['attempts']++;

            if ($challenge['attempts'] >= self::CHALLENGE_MAX_ATTEMPTS) {
                Cache::forget($key);
                $this->fail(429, 'two_factor_locked', 'Too many wrong codes. Please log in again.');
            }

            Cache::put($key, $challenge, now()->addMinutes(self::CHALLENGE_TTL_MINUTES));

            throw ValidationException::withMessages([
                $request->filled('recovery_code') ? 'recovery_code' : 'code' => 'The provided two-factor authentication code was invalid.',
            ]);
        }

        Cache::forget($key);

        return $this->tokenResponse($user, $challenge['device_name']);
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()->delete();

        return response()->json(null, 204);
    }

    public function logoutAll(Request $request): JsonResponse
    {
        $request->user()->tokens()->delete();

        return response()->json(null, 204);
    }

    private function challengeKey(string $token): string
    {
        return 'api-v1:2fa:'.hash('sha256', $token);
    }

    /** An authenticator code, or one of the user's single-use recovery codes. */
    private function challengePassed(Request $request, User $user): bool
    {
        if ($request->filled('code')) {
            return app(TwoFactorAuthenticationProvider::class)->verify(
                Fortify::currentEncrypter()->decrypt($user->two_factor_secret),
                $request->string('code')->toString()
            );
        }

        $recovery = collect($user->recoveryCodes())
            ->first(fn (string $code) => hash_equals($code, $request->string('recovery_code')->toString()));

        if ($recovery) {
            $user->replaceRecoveryCode($recovery);

            return true;
        }

        return false;
    }
}
