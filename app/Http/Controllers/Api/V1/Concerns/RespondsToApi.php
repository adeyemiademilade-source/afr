<?php

namespace App\Http\Controllers\Api\V1\Concerns;

use App\Http\Middleware\EnsureApiUserIsActive;
use App\Http\Resources\Api\V1\UserResource;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Exceptions\HttpResponseException;

/**
 * Shared response shapes for the v1 mobile API.
 *
 *  - Success:  { "data": ... }
 *  - Failure:  { "message": "...", "code": "machine_readable" }
 *              (validation failures keep Laravel's 422 { message, errors }).
 */
trait RespondsToApi
{
    /** Throw a JSON error with a stable machine-readable `code`. */
    protected function fail(int $status, string $code, string $message): never
    {
        throw new HttpResponseException(response()->json(['message' => $message, 'code' => $code], $status));
    }

    /**
     * Refuse accounts the mobile app does not serve before any token is
     * issued: disabled accounts and non client/vendor roles.
     */
    protected function ensureMobileAccount(User $user): void
    {
        if ($user->isDisabled()) {
            $this->fail(403, 'account_disabled', 'This account has been disabled. Contact an administrator.');
        }

        if (! in_array($user->role, EnsureApiUserIsActive::SUPPORTED_ROLES, true)) {
            $this->fail(403, 'role_not_supported', 'The mobile app is for clients and vendors. Please use the website.');
        }
    }

    /** A fresh device token (its ability is the user's role) plus the user. */
    protected function tokenResponse(User $user, string $deviceName, int $status = 200): JsonResponse
    {
        $token = $user->createToken($deviceName, [$user->role])->plainTextToken;

        return response()->json([
            'data' => [
                'token' => $token,
                'token_type' => 'Bearer',
                'user' => new UserResource($user->loadMissing($user->role === 'vendor' ? 'vendor' : 'client')),
            ],
        ], $status);
    }
}
