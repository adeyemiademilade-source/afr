<?php

namespace Tests\Unit;

use App\Support\PasswordPolicy;
use Illuminate\Support\Facades\Validator;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class PasswordPolicyTest extends TestCase
{
    private function passes(string $password): bool
    {
        return Validator::make(['password' => $password], ['password' => PasswordPolicy::rule()])->passes();
    }

    #[DataProvider('weak')]
    public function test_weak_passwords_are_rejected(string $password): void
    {
        $this->assertFalse($this->passes($password));
    }

    public static function weak(): array
    {
        return [
            'too short' => ['Ab1!xyz'],
            'eight chars' => ['Passw0rd!'],
            'no symbol' => ['Abcdefghij12'],
            'no number' => ['Abcdefghij!!'],
            'no upper case' => ['abcdefghij1!'],
            'no lower case' => ['ABCDEFGHIJ1!'],
            'only letters' => ['abcdefghijklmnop'],
        ];
    }

    public function test_a_strong_password_is_accepted(): void
    {
        $this->assertTrue($this->passes('Str0ng-Passw0rd!'));
    }

    public function test_the_hint_states_the_real_minimum(): void
    {
        $this->assertStringContainsString((string) PasswordPolicy::MIN_LENGTH, PasswordPolicy::hint());
    }
}
