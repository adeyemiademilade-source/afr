<?php

namespace App\Contracts;

interface CacNameSearchProvider
{
    /**
     * Checks CAC business-name availability.
     *
     * Returns ['available' => bool, 'similar' => string[]] on a normal
     * response, or null if the call itself failed (network error, non-2xx,
     * or an unexpected payload shape) — callers persist that as
     * succeeded = false rather than a false "taken" result.
     */
    public function checkName(string $name, string $entityType): ?array;

    /**
     * The raw upstream reply of the last checkName() call as
     * ['status' => int, 'body' => mixed], or null when no reply was received
     * (network error, provider not configured). Stored on the search row.
     *
     * @return array{status: int, body: mixed}|null
     */
    public function lastApiResponse(): ?array;
}