<?php

namespace App\Http\Controllers\Concerns;

use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\Response;

/**
 * Serves a privately stored upload without letting the browser run it.
 *
 * Only PDFs and JPEG/PNG images are shown inline; anything else (Word,
 * Excel, zip, or a file whose recorded type is unknown) is forced to
 * download as an opaque binary. X-Content-Type-Options stops the browser
 * from second-guessing the type and rendering an uploaded HTML/SVG file
 * as a page on this site's origin.
 */
trait ServesStoredFiles
{
    protected function serveStoredFile(string $path, ?string $filename, ?string $mimeType): Response
    {
        $inlineSafe = ['application/pdf', 'image/jpeg', 'image/png'];
        $mimeType = strtolower((string) $mimeType);
        $inline = in_array($mimeType, $inlineSafe, true);

        $headers = [
            'Content-Type' => $inline ? $mimeType : 'application/octet-stream',
            'X-Content-Type-Options' => 'nosniff',
        ];

        $disk = Storage::disk('local');

        return $inline
            ? $disk->response($path, $filename, $headers)
            : $disk->download($path, $filename, $headers);
    }
}
