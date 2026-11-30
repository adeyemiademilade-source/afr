<?php

namespace App\Http\Controllers\Api\V1\Auth;

use App\Actions\Fortify\ResetUserPassword;
use App\Concerns\PasswordValidationRules;
use App\Http\Controllers\Api\V1\Concerns\RespondsToApi;
use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Validation\ValidationException;

/**
 * Password reset and change for the mobile app.
 *
 *   POST /api/v1/auth/forgot-password   emails a reset link (opens the website's reset page)
 *   POST /api/v1/auth/reset-password    token from that link + new password
 *   PUT  /api/v1/me/password            change while signed in
 *
 * Any password change signs the account out of its other devices.
 */
class PasswordController extends Controller
{
    use PasswordValidationRules, RespondsToApi;

    public function forgot(Request $request): JsonResponse
    {
        $request->validate(['email' => ['required', 'string', 'email']]);

        Password::sendResetLink(['email' => $request->string('email')->toString()]);

        // Same answer whether or not the address has an account, so this
        // can't be used to find out who is registered.
        return response()->json(['message' => 'If that email is registered, a password reset link has been sent.']);
    }

    public function reset(Request $request, ResetUserPassword $resetter): JsonResponse
    {
        $request->validate([
            'token' => ['required', 'string'],
            'email' => ['required', 'string', 'email'],
            'password' => ['required', 'string'],
        ]);

        $status = Password::reset(
            $request->only('email', 'password', 'password_confirmation', 'token'),
            function (User $user) use ($request, $resetter) {
                // Same rules as the website (length, case, confirmation).
                $resetter->reset($user, $request->only('password', 'password_confirmation'));

                $user->tokens()->delete();

                event(new PasswordReset($user));
            }
        );

        if ($status !== Password::PASSWORD_RESET) {
            throw ValidationException::withMessages(['email' => __($status)]);
        }

        return response()->json(['message' => 'Your password has been reset. Please log in.']);
    }

    public function change(Request $request): JsonResponse
    {
        $user = $request->user();

        $request->validate([
            // Checked by hand: Laravel's `current_password` rule looks at
            // the session guard, which a token request doesn't have.
            'current_password' => ['required', 'string'],
            'password' => $this->passwordRules(),
        ]);

        if (! Hash::check($request->string('current_password')->toString(), $user->password)) {
            throw ValidationException::withMessages(['current_password' => 'The current password is incorrect.']);
        }

        $user->forceFill(['password' => $request->string('password')->toString()])->save();

        // Keep this device signed in, sign out the others.
        $user->tokens()->where('id', '!=', $user->currentAccessToken()->id)->delete();

        return response()->json(['message' => 'Password updated.']);
    }
}
