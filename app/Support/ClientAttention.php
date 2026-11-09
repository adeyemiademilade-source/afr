<?php

namespace App\Support;

use App\Models\Client;
use App\Models\Document;
use App\Models\DocumentRequest;
use App\Models\Engagement;
use App\Models\ServiceOrder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Collection;

/**
 * What a CLIENT has to do on an order, in one place: the My Orders row
 * highlight and the red count on the portal sidebar both read it.
 */
class ClientAttention
{
    /** First thing the client must do on this Engagement / ServiceOrder, or null. */
    public static function reasonFor(Model $payable): ?string
    {
        if (OrderPaymentState::for($payable)['state'] === OrderPaymentState::PAYABLE) {
            return 'Payment due';
        }

        if ($payable instanceof Engagement && $payable->needsIntake()) {
            return 'Intake needed';
        }

        $targets = [[$payable->getMorphClass(), $payable->getKey()]];
        if ($payable instanceof Engagement) {
            $payable->loadMissing('serviceOrders');
            foreach ($payable->serviceOrders as $so) {
                $targets[] = [$so->getMorphClass(), $so->getKey()];
            }
        }

        $matches = fn ($q) => $q->where(function ($w) use ($targets) {
            foreach ($targets as [$type, $id]) {
                $w->orWhere(fn ($x) => $x->where('documentable_type', $type)->where('documentable_id', $id));
            }
        });

        if ($matches(DocumentRequest::query()->open())->exists()) {
            return 'Documents requested';
        }

        if ($matches(Document::query()->where('status', 'rejected'))->exists()) {
            return 'Document rejected';
        }

        return null;
    }

    /**
     * Number of the client's orders (as My Orders lists them) needing action.
     *
     * Runs on every portal page load (the sidebar badge), so it must cost the
     * same however long the client's history is: everything is eager-loaded and
     * the document checks are one query per kind (chunked only for huge
     * histories) — never a query per order. The rules mirror reasonFor().
     */
    public static function orderCount(Client $client): int
    {
        $engagements = Engagement::where('client_id', $client->id)
            ->with(['payments', 'serviceOrders' => fn ($q) => $q->withCount('documents')])
            ->get();

        $standalone = ServiceOrder::where('client_id', $client->id)
            ->whereNull('engagement_id')
            ->with('payments')
            ->withCount('documents')
            ->get();

        // Every record a document request / rejected document can hang on.
        $idsByType = [];
        $track = function (Model $m) use (&$idsByType) {
            $idsByType[$m->getMorphClass()][] = $m->getKey();
        };
        foreach ($engagements as $engagement) {
            $track($engagement);
            $engagement->serviceOrders->each($track);
        }
        $standalone->each($track);

        $requested = self::flaggedTargets(DocumentRequest::query()->open(), $idsByType);
        $rejected = self::flaggedTargets(Document::query()->where('status', 'rejected'), $idsByType);

        $needsAction = function (Model $payable) use ($requested, $rejected): bool {
            if (OrderPaymentState::for($payable)['state'] === OrderPaymentState::PAYABLE) {
                return true;
            }

            if ($payable instanceof Engagement && $payable->needsIntake()) {
                return true;
            }

            $targets = [$payable];
            if ($payable instanceof Engagement) {
                $targets = array_merge($targets, $payable->serviceOrders->all());
            }

            foreach ($targets as $target) {
                $key = $target->getMorphClass().':'.$target->getKey();

                if (isset($requested[$key]) || isset($rejected[$key])) {
                    return true;
                }
            }

            return false;
        };

        return Collection::make($engagements)->concat($standalone)
            ->filter($needsAction)
            ->count();
    }

    /**
     * Set of "type:id" keys (among the given records) that the query matches.
     *
     * @param  \Illuminate\Database\Eloquent\Builder  $query
     * @param  array<string, array<int, int|string>>  $idsByType
     * @return array<string, true>
     */
    private static function flaggedTargets($query, array $idsByType): array
    {
        $found = [];

        foreach ($idsByType as $type => $ids) {
            foreach (array_chunk(array_unique($ids), 500) as $chunk) {
                (clone $query)
                    ->where('documentable_type', $type)
                    ->whereIn('documentable_id', $chunk)
                    ->get(['documentable_type', 'documentable_id'])
                    ->each(function ($row) use (&$found) {
                        $found[$row->documentable_type.':'.$row->documentable_id] = true;
                    });
            }
        }

        return $found;
    }
}
