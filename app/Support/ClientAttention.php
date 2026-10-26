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

    /** Number of the client's orders (as My Orders lists them) needing action. */
    public static function orderCount(Client $client): int
    {
        $engagements = Engagement::where('client_id', $client->id)->with('serviceOrders')->get();
        $standalone = ServiceOrder::where('client_id', $client->id)->whereNull('engagement_id')->get();

        return Collection::make($engagements)->concat($standalone)
            ->filter(fn (Model $m) => self::reasonFor($m) !== null)
            ->count();
    }
}
