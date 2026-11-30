<?php

namespace App\Http\Resources\Api\V1;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * The signed-in person as the mobile app sees them. Only what the app needs:
 * never the password hash, two-factor secrets or internal flags.
 *
 * @mixin User
 */
class UserResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'phone' => $this->phone,
            'role' => $this->role,
            'email_verified' => $this->hasVerifiedEmail(),
            'two_factor_enabled' => $this->two_factor_confirmed_at !== null,
            'avatar' => $this->avatar,
            'client_id' => $this->when($this->role === 'client', fn () => $this->client?->id),
            'vendor' => $this->when($this->role === 'vendor', fn () => $this->vendor ? [
                'id' => $this->vendor->id,
                'verification_status' => $this->vendor->verification_status,
            ] : null),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
