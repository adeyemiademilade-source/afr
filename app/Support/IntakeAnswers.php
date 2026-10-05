<?php

namespace App\Support;

use Illuminate\Support\Str;

/**
 * Pairs an order's stored intake answers with the question labels the
 * client actually saw, so order pages can show "question → response"
 * instead of raw keys.
 *
 * Answers live in a plain JSON blob keyed by question key (ServiceOrder.
 * details.answers, Engagement.answers), while the question text lives in
 * the service's / package's resolved intake_questions. Also surfaces the
 * name/domain the wizard's search step captured, which sit outside the
 * schema (proposed_name / proposed_domain).
 */
class IntakeAnswers
{
    private const HEADLINE_KEYS = [
        'proposed_name' => 'Proposed business name',
        'proposed_domain' => 'Proposed domain name',
    ];

    /**
     * @param  array<int, array<string, mixed>>  $questions  resolved intake_questions
     * @param  array<string, mixed>|null  $answers
     * @param  array<string, mixed>  $extras  values stored outside the answers blob
     * @return array<int, array{key: string, label: string, value: ?string}>
     */
    public static function resolve(array $questions, ?array $answers, array $extras = []): array
    {
        $values = array_merge($answers ?? [], array_filter($extras, fn ($v) => filled($v)));

        $rows = [];
        $seen = [];

        foreach (self::HEADLINE_KEYS as $key => $label) {
            if (filled($values[$key] ?? null)) {
                $rows[] = ['key' => $key, 'label' => $label, 'value' => self::stringify($values[$key])];
                $seen[$key] = true;
            }
        }

        foreach ($questions as $question) {
            $key = $question['key'] ?? null;

            if (! $key || isset($seen[$key])) {
                continue;
            }

            $rows[] = [
                'key' => $key,
                'label' => $question['label'] ?? Str::headline($key),
                'value' => self::stringify($values[$key] ?? null),
            ];
            $seen[$key] = true;
        }

        // Answers whose question has since been removed from the schema
        // (admin edited it, or a seeder re-ran) — still the client's
        // words, so don't silently drop them.
        foreach ($values as $key => $value) {
            if (isset($seen[$key]) || ! filled($value)) {
                continue;
            }

            $rows[] = ['key' => (string) $key, 'label' => Str::headline((string) $key), 'value' => self::stringify($value)];
        }

        return $rows;
    }

    protected static function stringify(mixed $value): ?string
    {
        if ($value === null || $value === '' || $value === []) {
            return null;
        }

        if (is_array($value)) {
            return implode(', ', array_map('strval', $value));
        }

        if (is_bool($value)) {
            return $value ? 'Yes' : 'No';
        }

        return (string) $value;
    }
}
