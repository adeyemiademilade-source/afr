<?php

namespace App\Support;

/**
 * One-off password for an account an admin creates on someone's behalf.
 *
 * Always satisfies PasswordPolicy (12+ characters, upper and lower case, a
 * number and a symbol). Look-alike characters (0/O, 1/l/I) are left out so
 * it can be typed from an email without guessing.
 */
class TemporaryPassword
{
    private const UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    private const LOWER = 'abcdefghijkmnopqrstuvwxyz';
    private const DIGITS = '23456789';
    private const SYMBOLS = '#$%&*+=?@';

    public static function generate(int $length = 14): string
    {
        $length = max($length, PasswordPolicy::MIN_LENGTH);

        // Two from every class guarantees the policy; the rest is random.
        $chars = [];
        foreach ([self::UPPER, self::LOWER, self::DIGITS, self::SYMBOLS] as $set) {
            $chars[] = self::pick($set);
            $chars[] = self::pick($set);
        }

        $all = self::UPPER.self::LOWER.self::DIGITS.self::SYMBOLS;
        while (count($chars) < $length) {
            $chars[] = self::pick($all);
        }

        // Fisher–Yates with a CSPRNG so the guaranteed characters aren't
        // always at the front.
        for ($i = count($chars) - 1; $i > 0; $i--) {
            $j = random_int(0, $i);
            [$chars[$i], $chars[$j]] = [$chars[$j], $chars[$i]];
        }

        return implode('', $chars);
    }

    private static function pick(string $set): string
    {
        return $set[random_int(0, strlen($set) - 1)];
    }
}
