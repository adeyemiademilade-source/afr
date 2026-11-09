<?php

namespace App\Support;

use Carbon\CarbonImmutable;
use Carbon\Exceptions\InvalidFormatException;
use Illuminate\Support\Str;

/**
 * Pure helpers for the internal KYC checks (BVN / NIN / TIN): shape checks,
 * masking, hashing, comparing what an operator typed against what a provider
 * returned, and scrubbing provider payloads before they're kept.
 */
class Kyc
{
    /** The types looked up through Interswitch (TIN is a manual portal check). */
    public const LOOKUP_TYPES = ['bvn', 'nin'];

    public const TYPES = ['bvn', 'nin', 'tin'];

    public const LABELS = ['bvn' => 'BVN', 'nin' => 'NIN', 'tin' => 'TIN'];

    /** Keys that carry biometrics / images — never kept, never sent to the browser. */
    private const SENSITIVE_KEY_PATTERN = '/image|photo|picture|signature|base64|biometric|fingerprint/i';

    private const DATE_FORMATS = ['Y-m-d', 'd-m-Y', 'd/m/Y', 'd-M-Y', 'd-F-Y', 'd M Y', 'Y/m/d', 'd.m.Y'];

    /** Strips spaces (and dashes for BVN/NIN) so pasted numbers compare cleanly. */
    public static function normalise(string $type, string $value): string
    {
        $value = trim($value);

        return $type === 'tin'
            ? preg_replace('/\s+/', '', $value)
            : preg_replace('/[\s\-]+/', '', $value);
    }

    /** BVN and NIN are both exactly 11 digits. */
    public static function hasValidShape(string $type, string $value): bool
    {
        return in_array($type, ['bvn', 'nin'], true)
            ? (bool) preg_match('/^\d{11}$/', $value)
            : (bool) preg_match('/^[0-9\-]{6,20}$/', $value);
    }

    /**
     * Offline sanity check of a TIN's shape. This only says whether it LOOKS
     * like a Nigerian TIN — it can never say the TIN exists. Existence needs
     * the JTB portal (free) or a paid API. The formats are the commonly
     * published ones (JTB 10 digits, FIRS 8 digits + dash + 4 digits), so an
     * "unusual" result is a prompt to look closer, not proof of a bad TIN.
     *
     * @return array{ok: bool, kind: string, note: string}
     */
    public static function tinFormat(string $tin): array
    {
        $tin = self::normalise('tin', $tin);

        return match (true) {
            (bool) preg_match('/^\d{10}$/', $tin) => ['ok' => true, 'kind' => 'JTB (10 digits)', 'note' => 'Matches the 10-digit JTB format.'],
            (bool) preg_match('/^\d{8}-\d{4}$/', $tin) => ['ok' => true, 'kind' => 'FIRS (8-4)', 'note' => 'Matches the older FIRS 8-digit-dash-4-digit format.'],
            (bool) preg_match('/^\d{12}$/', $tin) => ['ok' => true, 'kind' => 'FIRS (12 digits)', 'note' => 'Looks like a FIRS TIN written without the dash.'],
            (bool) preg_match('/^\d{11}$/', $tin) => ['ok' => true, 'kind' => '11 digits', 'note' => 'Same length as a NIN — individuals may be identified by NIN-based TINs. Check it on the portal.'],
            default => ['ok' => false, 'kind' => 'Unusual', 'note' => 'Not one of the usual TIN formats. Re-check how it was typed, then confirm on the portal.'],
        };
    }

    /** "*******1234" — enough to recognise a number, useless to anyone else. */
    public static function mask(string $value): string
    {
        $length = strlen($value);

        return $length <= 4 ? str_repeat('*', $length) : str_repeat('*', $length - 4).substr($value, -4);
    }

    /** Keyed hash for spotting repeat lookups without keeping the number. */
    public static function hash(string $type, string $value): string
    {
        return hash_hmac('sha256', $type.':'.$value, (string) config('app.key'));
    }

    public static function maskPhone(?string $phone): ?string
    {
        $digits = preg_replace('/\D+/', '', (string) $phone);

        return $digits === '' ? null : self::mask($digits);
    }

    /** Recursively removes image/biometric fields from a provider payload. */
    public static function scrub(mixed $data): mixed
    {
        if (! is_array($data)) {
            return $data;
        }

        $clean = [];
        foreach ($data as $key => $value) {
            if (is_string($key) && preg_match(self::SENSITIVE_KEY_PATTERN, $key)) {
                continue;
            }
            $clean[$key] = self::scrub($value);
        }

        return $clean;
    }

    /**
     * Provider payload fit to keep: images/biometrics removed (scrub) and the
     * full identity number replaced by its masked form wherever it appears,
     * since only the masked number is ever stored.
     */
    public static function sanitisePayload(mixed $data, string $number): mixed
    {
        $data = self::scrub($data);

        if ($number === '') {
            return $data;
        }

        $mask = self::mask($number);
        $walk = function (mixed $value) use (&$walk, $number, $mask): mixed {
            if (is_array($value)) {
                return array_map($walk, $value);
            }

            return is_string($value) ? str_replace($number, $mask, $value) : $value;
        };

        return $walk($data);
    }

    /**
     * What a lookup cost the business: the price set in the admin settings when the provider
     * answered with an outcome it bills for, otherwise null (not billed).
     */
    public static function callCost(string $type, string $outcome): ?float
    {
        if (! in_array($outcome, (array) config('kyc.billable_statuses', ['verified']), true)) {
            return null;
        }

        return \App\Models\CacNameSearchSetting::current()->kycPriceFor($type);
    }

    public static function parseDate(?string $value): ?CarbonImmutable
    {
        $value = trim((string) $value);

        if ($value === '') {
            return null;
        }

        foreach (self::DATE_FORMATS as $format) {
            // Carbon 3 throws on a format that doesn't fit (older versions
            // returned false); either way, just try the next format.
            try {
                $date = CarbonImmutable::createFromFormat('!'.$format, $value);
            } catch (InvalidFormatException) {
                continue;
            }

            $errors = CarbonImmutable::getLastErrors();

            if ($date !== false && (! $errors || ($errors['warning_count'] === 0 && $errors['error_count'] === 0))) {
                return $date;
            }
        }

        return null;
    }

    /**
     * Does every name the operator typed appear in the provider's name? Order
     * and extra (middle) names don't matter. Null = nothing to compare.
     *
     * @param  array<string, mixed>  $details  normalised provider details
     */
    public static function matchName(?string $first, ?string $last, array $details): ?bool
    {
        return self::namesMatch(
            trim($first.' '.$last),
            trim(($details['first_name'] ?? '').' '.($details['middle_name'] ?? '').' '.($details['last_name'] ?? ''))
        );
    }

    /** Same rule for two free-text names (e.g. the name on the TIN portal vs the name we expect). */
    public static function namesMatch(?string $expected, ?string $returned): ?bool
    {
        $submitted = self::nameTokens((string) $expected);
        $actual = self::nameTokens((string) $returned);

        if ($submitted === [] || $actual === []) {
            return null;
        }

        return array_diff($submitted, $actual) === [];
    }

    /** Null when either side is missing or unreadable. */
    public static function matchDob(?string $submitted, ?string $returned): ?bool
    {
        $a = self::parseDate($submitted);
        $b = self::parseDate($returned);

        return $a && $b ? $a->isSameDay($b) : null;
    }

    /** @return list<string> */
    private static function nameTokens(string $name): array
    {
        $name = Str::of($name)->ascii()->lower()->replaceMatches('/[^a-z\s]/', ' ')->squish()->toString();

        return $name === '' ? [] : array_values(array_unique(explode(' ', $name)));
    }
}
