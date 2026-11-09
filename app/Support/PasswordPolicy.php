<?php

namespace App\Support;

use Illuminate\Validation\Rules\Password;

/**
 * The password rule for every sign-up, reset, profile and admin-created
 * account (wired up as Password::defaults() in AppServiceProvider).
 *
 * At least 12 characters with upper and lower case letters, a number and a
 * symbol. Production additionally rejects passwords found in known data
 * breaches (haveibeenpwned.org range API; it fails open if unreachable).
 */
class PasswordPolicy
{
    public const MIN_LENGTH = 12;

    public static function rule(bool $rejectBreached = false): Password
    {
        $rule = Password::min(self::MIN_LENGTH)
            ->mixedCase()
            ->letters()
            ->numbers()
            ->symbols();

        return $rejectBreached ? $rule->uncompromised() : $rule;
    }

    /** Shown under password fields so people know the rule before submitting. */
    public static function hint(): string
    {
        return 'At least ' . self::MIN_LENGTH . ' characters, with upper and lower case letters, a number and a symbol.';
    }
}
