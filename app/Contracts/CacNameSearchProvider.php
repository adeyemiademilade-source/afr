<?php

namespace App\Contracts;

interface CacNameSearchProvider
{
    
    public function checkName(string $name, string $entityType): ?array;

    /**
     
     * @return array{status: int, body: mixed}|null
     */
    public function lastApiResponse(): ?array;
}