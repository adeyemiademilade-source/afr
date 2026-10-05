<?php

namespace App\Support;

use App\Models\Advisor;
use App\Models\Engagement;
use App\Models\ServiceOrder;
use Illuminate\Support\Collection;

/**
 * Everything an advisor is working on, in one place — shared by the
 * advisor dashboard and My Cases so both always agree.
 *
 * Admin can hand work to an advisor in more than one way, and the old
 * lookup (engagements.advisor_id only) saw just one of them:
 *
 *   1. Engagement assigned to the advisor        -> engagements.advisor_id
 *      (Admin\EngagementController::assignAdvisor). The advisor OWNS the
 *      whole case and sees every filing on it.
 *   2. Individual service order assigned         -> service_orders.advisor_id
 *      (Admin > Service orders). If that order sits inside an engagement
 *      the advisor doesn't own, they are involved in that case but only
 *      ever see and work THEIR OWN filings. If it has no engagement at
 *      all (a standalone order from the individual-services marketplace)
 *      it is listed as its own single-order case.
 *
 * The client's primary advisor (clients.advisor_id) is deliberately NOT
 * work assignment — it's the point-of-contact shown in the client portal
 * — so it doesn't put anything in this list.
 */
class AdvisorCases
{
    public static function owns(Engagement $engagement, Advisor $advisor): bool
    {
        // (int) on both sides: some drivers hand ids back as strings.
        return (int) $engagement->advisor_id === (int) $advisor->id;
    }

    public static function orderIsMine(ServiceOrder $order, Advisor $advisor): bool
    {
        return $order->advisor_id !== null && (int) $order->advisor_id === (int) $advisor->id;
    }

    /** The service orders of $engagement this advisor is allowed to see/work. */
    public static function visibleOrders(Engagement $engagement, Advisor $advisor): Collection
    {
        return self::owns($engagement, $advisor)
            ? $engagement->serviceOrders
            : $engagement->serviceOrders->filter(fn (ServiceOrder $o) => self::orderIsMine($o, $advisor))->values();
    }

    /** True when the advisor owns the engagement or holds at least one of its orders. */
    public static function isInvolved(Engagement $engagement, Advisor $advisor): bool
    {
        return self::owns($engagement, $advisor) || self::visibleOrders($engagement, $advisor)->isNotEmpty();
    }

    /** Same roll-up as the Engagement::status accessor, over any subset of orders. */
    public static function rollupStatus(Collection $orders): string
    {
        if ($orders->isEmpty()) {
            return 'pending_payment';
        }

        if ($orders->every(fn (ServiceOrder $o) => $o->status === 'cancelled')) {
            return 'cancelled';
        }

        $active = $orders->reject(fn (ServiceOrder $o) => $o->status === 'cancelled');

        if ($active->every(fn (ServiceOrder $o) => $o->status === 'completed')) {
            return 'completed';
        }

        if ($active->every(fn (ServiceOrder $o) => $o->status === 'pending_payment')) {
            return 'pending_payment';
        }

        return 'in_progress';
    }

    /**
     * Engagements the advisor owns OR holds at least one filing of.
     * Relations are eager-loaded because the status/documents accessors
     * on Engagement need serviceOrders.documents.
     */
    public static function engagements(Advisor $advisor): Collection
    {
        return Engagement::query()
            ->where(fn ($q) => $q
                ->where('advisor_id', $advisor->id)
                ->orWhereHas('serviceOrders', fn ($s) => $s->where('advisor_id', $advisor->id)))
            ->with([
                'client:id,name',
                'package:id,name,service_type',
                'serviceOrders.service:id,name',
                'serviceOrders.documents',
                'documents',
            ])
            ->latest()
            ->get();
    }

    /** Orders assigned straight to the advisor that belong to no engagement. */
    public static function standaloneOrders(Advisor $advisor): Collection
    {
        return ServiceOrder::query()
            ->where('advisor_id', $advisor->id)
            ->whereNull('engagement_id')
            ->with(['client:id,name', 'service:id,name', 'documents'])
            ->latest()
            ->get();
    }

    /**
     * One normalised row per case, newest first — what My Cases lists and
     * what the dashboard rolls up. `url` is built server-side so the pages
     * never depend on the static ziggy.js containing the newest routes.
     */
    public static function rows(Advisor $advisor): Collection
    {
        $fromEngagements = self::engagements($advisor)->map(function (Engagement $e) use ($advisor) {
            $owner = self::owns($e, $advisor);
            $orders = self::visibleOrders($e, $advisor);

            $documents = $orders->flatMap(fn (ServiceOrder $o) => $o->documents);
            if ($owner) {
                $documents = $documents->merge($e->documents);
            }

            return [
                'key' => 'engagement-' . $e->id,
                'kind' => 'engagement',
                'id' => $e->id,
                'reference' => $e->reference,
                'client_name' => $e->client?->name,
                'service_name' => $e->package?->name,
                'status' => $owner ? $e->status : self::rollupStatus($orders),
                // SLA is a case-level promise, so it only means something to the owner.
                'sla_status' => $owner ? $e->sla_status : null,
                'documents_required' => (int) $orders->sum(fn (ServiceOrder $o) => $o->details['documents_required'] ?? 0),
                'documents_uploaded' => (int) $orders->sum(fn (ServiceOrder $o) => $o->documents->count()),
                'documents_pending' => $documents->unique('id')->filter(fn ($d) => $d->status === 'pending')->count(),
                'created_at' => $e->created_at,
                'url' => route('admin.advisor.cases.show', $e->id),
            ];
        });

        $fromOrders = self::standaloneOrders($advisor)->map(fn (ServiceOrder $o) => [
            'key' => 'order-' . $o->id,
            'kind' => 'order',
            'id' => $o->id,
            'reference' => $o->reference,
            'client_name' => $o->client?->name,
            'service_name' => $o->service?->name,
            'status' => $o->status,
            'sla_status' => null,
            'documents_required' => (int) ($o->details['documents_required'] ?? 0),
            'documents_uploaded' => $o->documents->count(),
            'documents_pending' => $o->documents->filter(fn ($d) => $d->status === 'pending')->count(),
            'created_at' => $o->created_at,
            'url' => route('admin.advisor.cases.orders.show', $o->id),
        ]);

        return $fromEngagements->concat($fromOrders)->sortByDesc('created_at')->values();
    }
}