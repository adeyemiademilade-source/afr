<?php

namespace App\Observers;

use App\Models\Document;
use App\Models\Engagement;
use App\Models\ServiceOrder;
use App\Notifications\ClientDocumentReceivedNotification;
use App\Notifications\DocumentStatusNotification;
use App\Observers\Concerns\NotifiesAdvisor;
use App\Support\CaseActivityLog;
use Illuminate\Support\Facades\Cache;

class DocumentObserver
{
    use NotifiesAdvisor;

    /** Several files in a row on the same case read as one event, not five. */
    private const BURST_MINUTES = 10;

    public function created(Document $document): void
    {
        CaseActivityLog::documentCreated($document);

        $this->notifyAdvisors($document, 'uploaded');
    }

    public function updated(Document $document): void
    {
        CaseActivityLog::documentUpdated($document);

        // The client swapped in a new file (Client\DocumentController::
        // replace() resets it to pending) — it's waiting on the advisor again.
        if ($document->wasChanged('file_path') && $document->status === 'pending') {
            $this->notifyAdvisors($document, 'replaced');
        }

        if (! $document->wasChanged('status')) {
            return;
        }

        // Only a decision is news to the client. A document going back to
        // pending (they replaced the file, or the advisor reopened it) used
        // to send "updated to pending" by email and SMS.
        if (! in_array($document->status, ['approved', 'rejected'], true)) {
            return;
        }

        $document->client?->user?->notify(new DocumentStatusNotification($document));
    }

    /**
     * Tells whoever is working the owning case or filing that the client
     * handed them something to review. Staff-provided documents are skipped
     * (nothing to review), and so are documents on work nobody holds yet —
     * which is also why the order wizard's initial uploads stay quiet.
     *
     * Recipients mirror who can actually see the document in My Cases: the
     * advisor holding the filing, plus the case owner when that's someone
     * else. At most one notification per advisor per case/filing per
     * BURST_MINUTES.
     */
    private function notifyAdvisors(Document $document, string $event): void
    {
        if ($document->source !== 'client') {
            return;
        }

        $target = $document->documentable;

        $advisorIds = match (true) {
            $target instanceof Engagement => [$target->advisor_id],
            $target instanceof ServiceOrder => [$target->advisor_id, $target->engagement?->advisor_id],
            default => [],
        };

        foreach (array_unique(array_filter($advisorIds)) as $advisorId) {
            $key = sprintf('advisor-doc-notify:%s:%d:%s:%d', $event, $advisorId, class_basename($target), $target->getKey());

            if (! Cache::add($key, true, now()->addMinutes(self::BURST_MINUTES))) {
                continue;
            }

            $this->notifyAdvisor($advisorId, new ClientDocumentReceivedNotification($document, $event));
        }
    }
}