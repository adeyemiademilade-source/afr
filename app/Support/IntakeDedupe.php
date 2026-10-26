<?php

namespace App\Support;

/**
 * Decides which intake questions the post-payment cart intake page
 * (Client\CartController::intake()) actually needs to show.
 *
 * A cart Engagement can hold a package plus several services, and each of
 * those resolves its questions from a ServiceType schema — so the same
 * question ("Nature of business", "Proposed business name", ...) easily
 * appears on the package card and again on one or more service cards.
 * Asking it once is enough: the first place a question appears (headline
 * name/domain fields, then the package, then each order in display order)
 * is the one the client sees; later copies are hidden, and
 * Client\CartController::storeIntake() copies the answer into them on save
 * (see mirrors below) so every ServiceOrder/Engagement still ends up with
 * a complete set of answers for the advisor.
 *
 * Two questions are "the same" when their labels match (ignoring case and
 * punctuation), or their keys match AND they are the same kind of field
 * (same type and options) AND the key is one of SHARED_KEYS — the
 * identity/contact fields the intake forms deliberately reuse across
 * services. A shared key with a different shape (say a free-text "size"
 * vs a select "size") is kept visible, and so is a generic key that
 * merely happens to repeat with different wording ("declaration",
 * "terms_acknowledgement", "constraints" ...): those are different
 * questions, and collapsing them showed the client another service's
 * question (and copied its answer — even a consent tick — into the
 * hidden one). Consent checkboxes only ever dedupe on identical wording.
 */
class IntakeDedupe
{
    /**
     * Keys that mean the same thing on every form that uses them, so a
     * differently-worded copy ("Contact person" vs "Full name") is still
     * the same question.
     */
    public const SHARED_KEYS = [
        'full_name', 'email', 'phone', 'preferred_contact',
        'business_name', 'cac_rc_number', 'business_address',
        'nature_of_business', 'business_activity', 'business_description',
        'employee_count',
    ];

    /**
     * @param  array<int, array<string, mixed>>  $packageQuestions  the package's resolved questions ([] when none)
     * @param  array<int, array<int, array<string, mixed>>>  $orderQuestions  service order id => that order's questions, in display order
     * @param  array<string, string>  $headline  key => label of fields the page already asks above the cards (proposed_name / proposed_domain)
     * @return array{
     *     package: array<int, array<string, mixed>>,
     *     package_mirrors: array<string, array{scope: string, id: int|null, key: string}>,
     *     visible: array<int, array<int, array<string, mixed>>>,
     *     mirrors: array<int, array<string, array{scope: string, id: int|null, key: string}>>
     * }
     */
    public static function plan(array $packageQuestions, array $orderQuestions, array $headline = []): array
    {
        $byLabel = [];
        $byKey = [];

        foreach ($headline as $key => $label) {
            $source = ['scope' => 'headline', 'id' => null, 'key' => (string) $key];
            $byKey[(string) $key]['*'] = $source;
            if (($sig = self::labelSig($label)) !== '') {
                $byLabel[$sig] ??= $source;
            }
        }

        $package = [];
        $packageMirrors = [];
        foreach ($packageQuestions as $question) {
            $source = self::match($question, $byLabel, $byKey);

            if ($source !== null) {
                if (($question['key'] ?? null) !== null) {
                    $packageMirrors[$question['key']] = $source;
                }

                continue;
            }

            self::register($question, ['scope' => 'package', 'id' => null, 'key' => (string) ($question['key'] ?? '')], $byLabel, $byKey);
            $package[] = $question;
        }

        $visible = [];
        $mirrors = [];
        foreach ($orderQuestions as $orderId => $questions) {
            $visible[$orderId] = [];
            $mirrors[$orderId] = [];

            foreach ($questions as $question) {
                $source = self::match($question, $byLabel, $byKey);

                if ($source !== null) {
                    if (($question['key'] ?? null) !== null) {
                        $mirrors[$orderId][$question['key']] = $source;
                    }

                    continue;
                }

                self::register($question, ['scope' => 'order', 'id' => (int) $orderId, 'key' => (string) ($question['key'] ?? '')], $byLabel, $byKey);
                $visible[$orderId][] = $question;
            }
        }

        return [
            'package' => $package,
            'package_mirrors' => $packageMirrors,
            'visible' => $visible,
            'mirrors' => $mirrors,
        ];
    }

    /** @return array{scope: string, id: int|null, key: string}|null */
    protected static function match(array $question, array $byLabel, array $byKey): ?array
    {
        $sig = self::labelSig($question['label'] ?? '');
        if ($sig !== '' && isset($byLabel[$sig])) {
            return $byLabel[$sig];
        }

        $key = $question['key'] ?? null;
        if ($key === null || ! isset($byKey[$key])) {
            return null;
        }

        // Headline fields (proposed_name / proposed_domain) always win.
        if (isset($byKey[$key]['*'])) {
            return $byKey[$key]['*'];
        }

        return self::keyIsShared($question)
            ? ($byKey[$key][self::shape($question)] ?? null)
            : null;
    }

    protected static function register(array $question, array $source, array &$byLabel, array &$byKey): void
    {
        if (($sig = self::labelSig($question['label'] ?? '')) !== '') {
            $byLabel[$sig] ??= $source;
        }

        if (($key = $question['key'] ?? null) !== null) {
            $byKey[$key][self::shape($question)] ??= $source;
        }
    }

    /** May this question be matched to an earlier one by key alone (i.e. despite different wording)? */
    protected static function keyIsShared(array $question): bool
    {
        return ($question['type'] ?? 'text') !== 'checkbox'
            && in_array($question['key'] ?? null, self::SHARED_KEYS, true);
    }

    protected static function labelSig(string $label): string
    {
        return trim((string) preg_replace('/[^a-z0-9]+/', ' ', strtolower($label)));
    }

    protected static function shape(array $question): string
    {
        $options = array_map('strval', $question['options'] ?? []);
        sort($options);

        return ($question['type'] ?? 'text') . '|' . implode('|', $options);
    }
}