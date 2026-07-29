<?php

namespace App\Observers;

use App\Models\Document;
use App\Notifications\DocumentStatusNotification;

class DocumentObserver
{
    public function updated(Document $document): void
    {
        if (! $document->wasChanged('status')) {
            return;
        }

        $document->client?->user?->notify(new DocumentStatusNotification($document));
    }
}