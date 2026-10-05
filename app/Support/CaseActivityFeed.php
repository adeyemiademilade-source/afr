<?php

namespace App\Support;

use App\Models\Advisor;
use App\Models\CaseActivity;
use App\Models\Engagement;
use App\Models\ServiceOrder;
use Illuminate\Support\Collection;

/**
 * Reads the audit trail for display, applying the same visibility rules as
 * the rest of My Cases: the owner of a case sees its whole history, an
 * advisor who only holds some of its filings sees the history of THOSE
 * filings (never case-level events or other advisors' filings), and a
 * standalone order shows its own.
 */
class CaseActivityFeed
{
    /** Newest entries shown; the table keeps everything. */
    private const LIMIT = 200;

    /** Whole case — admin/staff, and the advisor who owns it. */
    public static function forEngagement(Engagement $engagement): Collection
    {
        return self::payloads(CaseActivity::query()->where('engagement_id', $engagement->id));
    }

    /** What $advisor is allowed to see of $engagement's history. */
    public static function forAdvisorOnEngagement(Engagement $engagement, Advisor $advisor): Collection
    {
        if (AdvisorCases::owns($engagement, $advisor)) {
            return self::forEngagement($engagement);
        }

        $orderIds = $engagement->serviceOrders()
            ->where('advisor_id', $advisor->id)
            ->pluck('id');

        return self::payloads(
            CaseActivity::query()
                ->where('engagement_id', $engagement->id)
                ->whereIn('service_order_id', $orderIds)
        );
    }

    public static function forOrder(ServiceOrder $order): Collection
    {
        return self::payloads(CaseActivity::query()->where('service_order_id', $order->id));
    }

    private static function payloads($query): Collection
    {
        return $query
            ->with(['serviceOrder:id,reference,service_id', 'serviceOrder.service:id,name'])
            // id breaks ties between rows written in the same second.
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->limit(self::LIMIT)
            ->get()
            ->map(fn (CaseActivity $a) => [
                'id' => $a->id,
                'event' => $a->event,
                'summary' => $a->summary,
                'actor_name' => $a->actorLabel(),
                'actor_role' => $a->actor_role,
                // Which filing it concerns — null for case-level events.
                'filing' => $a->serviceOrder
                    ? trim($a->serviceOrder->reference . ($a->serviceOrder->service ? ' · ' . $a->serviceOrder->service->name : ''))
                    : null,
                // Notes edits carry the before/after text so the page can show it.
                'detail' => $a->event === 'notes_changed' ? [
                    'from' => $a->properties['from'] ?? null,
                    'to' => $a->properties['to'] ?? null,
                ] : null,
                'created_at' => $a->created_at?->toIso8601String(),
            ])
            ->values();
    }
}
