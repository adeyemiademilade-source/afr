<?php

namespace App\Support;

use App\Models\User;

/**
 * How much of a user's profile is filled in — drives the completion
 * banner shown across the portal and the progress card on
 * Settings > Profile. Every field counts equally; add or remove an entry
 * in FIELDS and the percentage follows.
 */
class ProfileCompletion
{
    /** @var array<string, string> column => label shown to the user */
    public const FIELDS = [
        'name' => 'Full name',
        'email' => 'Email address',
        'username' => 'Username',
        'phone' => 'Phone number',
        'avatar_path' => 'Profile photo',
        'date_of_birth' => 'Date of birth',
        'address' => 'Address',
        'city' => 'City',
        'state' => 'State',
        'nationality' => 'Nationality',
        'occupation' => 'Occupation',
    ];

    /**
     * @return array{percent: int, completed: int, total: int, missing: array<int, array{key: string, label: string}>}
     */
    public static function for(User $user): array
    {
        $missing = [];

        foreach (self::FIELDS as $key => $label) {
            $value = $user->{$key};

            if ($value === null || (is_string($value) && trim($value) === '')) {
                $missing[] = ['key' => $key, 'label' => $label];
            }
        }

        $total = count(self::FIELDS);
        $completed = $total - count($missing);

        return [
            'percent' => (int) round($completed / $total * 100),
            'completed' => $completed,
            'total' => $total,
            'missing' => $missing,
        ];
    }
}
