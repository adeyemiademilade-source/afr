<?php

namespace App\Services\Concerns;

use Illuminate\Http\Client\Response;

/**
 * Lets a CacNameSearchProvider hand back the raw upstream response of its last
 * checkName() call, so CacNameSearchController can store it on the
 * cac_name_searches row (api_response) and the admin index can show exactly
 * what the provider said — including non-2xx replies, where checkName()
 * itself only returns null.
 */
trait CapturesApiResponse
{
    /** Longest non-JSON body kept, so an HTML error page can't bloat the row. */
    private const API_RESPONSE_BODY_LIMIT = 20000;

    /** @var array{status: int, body: mixed}|null */
    protected ?array $lastApiResponse = null;

    protected function captureApiResponse(?Response $response): void
    {
        if ($response === null) {
            $this->lastApiResponse = null;

            return;
        }

        $this->lastApiResponse = [
            'status' => $response->status(),
            'body' => $response->json() ?? mb_substr($response->body(), 0, self::API_RESPONSE_BODY_LIMIT),
        ];
    }

    /** @return array{status: int, body: mixed}|null */
    public function lastApiResponse(): ?array
    {
        return $this->lastApiResponse;
    }
}
