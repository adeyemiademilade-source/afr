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
}