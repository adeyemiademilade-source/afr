<?php

namespace App\Models;

use Database\Factories\UserFactory;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Facades\Storage;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;
use Laravel\Fortify\TwoFactorAuthenticatable;

#[Fillable([
    'name', 'email', 'phone', 'password', 'role', 'google_id',
    'username', 'avatar_path', 'date_of_birth', 'address', 'city', 'state', 'nationality', 'occupation',
])]
#[Hidden(['password', 'two_factor_secret', 'two_factor_recovery_codes', 'remember_token'])]
class User extends Authenticatable implements MustVerifyEmail
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, Notifiable, TwoFactorAuthenticatable;

    /**
     * Serialized with every user (and so shared to the front end as
     * auth.user.avatar, which UserInfo already reads).
     *
     * @var list<string>
     */
    protected $appends = ['avatar'];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'disabled_at' => 'datetime',
            'date_of_birth' => 'date:Y-m-d',
            'password' => 'hashed',
            'two_factor_confirmed_at' => 'datetime',
        ];
    }

    /**
     * Public URL of the uploaded profile photo, or null when there isn't
     * one (the UI then falls back to the user's initials). New photos live
     * on the web-served `uploads` disk (root-relative URL, so a wrong
     * APP_URL can't break it); photos uploaded before that move are still
     * on the `public` disk, so fall back to it when the file isn't on
     * `uploads`.
     */
    protected function avatar(): Attribute
    {
        return Attribute::get(function () {
            if (! $this->avatar_path) {
                return null;
            }

            if (Storage::disk('uploads')->exists($this->avatar_path)) {
                return '/uploads/'.ltrim($this->avatar_path, '/');
            }

            return Storage::disk('public')->url($this->avatar_path);
        });
    }

    public function hasRole(string $role): bool
    {
        return $this->role === $role;
    }

    /**
     * Whether an admin has disabled this account. Disabled accounts are
     * blocked from authenticating (see FortifyServiceProvider's
     * authenticateUsing callback) but remain in the database.
     */
    public function isDisabled(): bool
    {
        return $this->disabled_at !== null;
    }

    /**
     * The client profile for this user — populated for accounts created
     * via the public registration flow (ClientSeeder sets role: 'client').
     * Not every user has one — admin/staff/agent/vendor accounts won't.
     */
    public function client(): HasOne
    {
        return $this->hasOne(Client::class);
    }

    /**
     * The vendor profile for this user — populated for accounts with
     * role: 'vendor'. Mirrors client() above. Not every user has one.
     */
    public function vendor(): HasOne
    {
        return $this->hasOne(Vendor::class);
    }

    /** Departments whose support tickets this staff member / advisor works. */
    public function departments(): BelongsToMany
    {
        return $this->belongsToMany(Department::class)->withTimestamps();
    }

    public function advisor(): HasOne 
    { 
        return $this->hasOne(Advisor::class); 
    }

    /**
     * Phone number used by the "sms" notification channel
     * (see App\Notifications\Channels\SmsChannel). Assumes a `phone`
     * column on users — add a migration for it if one doesn't exist yet.
     */
    public function routeNotificationForSms(): ?string
    {
        return $this->phone;
    }

    /**
     * Overrides MustVerifyEmail's default so verification emails go
     * through the queue instead of sending inline — a transient mail
     * failure (provider rate limit, etc.) then retries in the
     * background instead of 500ing the registration/resend request.
     */
    public function sendEmailVerificationNotification(): void
    {
        $this->notify(new \App\Notifications\QueuedVerifyEmail());
    }
}