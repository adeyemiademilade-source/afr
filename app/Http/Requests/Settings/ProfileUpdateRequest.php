<?php

namespace App\Http\Requests\Settings;

use App\Concerns\ProfileValidationRules;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use App\Models\User;

class ProfileUpdateRequest extends FormRequest
{
    use ProfileValidationRules;

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        // The extra profile details live here rather than in
        // ProfileValidationRules, which registration shares — signing up
        // must not start requiring them.
        return [
            ...$this->profileRules($this->user()->id),
            'username' => [
                'nullable', 'string', 'min:3', 'max:30', 'alpha_dash:ascii',
                Rule::unique(User::class)->ignore($this->user()->id),
            ],
            'phone' => ['nullable', 'string', 'max:20', 'regex:/^[0-9+()\-\s]{7,20}$/'],
            'date_of_birth' => ['nullable', 'date', 'before:today', 'after:1900-01-01'],
            'address' => ['nullable', 'string', 'max:255'],
            'city' => ['nullable', 'string', 'max:100'],
            'state' => ['nullable', 'string', 'max:100'],
            'nationality' => ['nullable', 'string', 'max:100'],
            'occupation' => ['nullable', 'string', 'max:150'],
            // Changing the sign-in email needs the current password, so a
            // hijacked session alone can't be used to take the account over
            // via password reset. Accounts that only ever sign in with Google
            // have no password of their own to ask for.
            'current_password' => [
                Rule::requiredIf(fn () => $this->emailIsChanging() && ! $this->user()->google_id),
                'nullable',
                'string',
                'current_password',
            ],
        ];
    }

    public function messages(): array
    {
        return [
            'phone.regex' => 'Enter a valid phone number, e.g. +234 801 234 5678.',
            'username.alpha_dash' => 'Usernames can only contain letters, numbers, dashes and underscores.',
        ];
    }

    private function emailIsChanging(): bool
    {
        return mb_strtolower(trim((string) $this->input('email')))
            !== mb_strtolower((string) $this->user()->email);
    }
}
