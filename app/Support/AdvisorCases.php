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
                // Only what rows() reads (id + status, and the morph keys that
                // tie them to their owner) — a list of many cases would
                // otherwise hydrate every column of every document.
                'serviceOrders.documents:id,documentable_type,documentable_id,status',
                'documents:id,documentable_type,documentable_id,status',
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
            ->with(['client:id,name', 'service:id,name', 'documents:id,documentable_type,documentable_id,status'])
            ->latest()
            ->get();
    }

    /**
     * One normalised row per case, newest first — what My Cases lists and
     * what the dashboard rolls up. `url` is built server-side so the pages
     * never depend on the static ziggy.js containing the newest routes.
     */
    /** [needs_attention, reason] for one case row — advisor-side rule. */
    private static function attention(string $status, ?string $sla, int $docsPending): array
    {
        if (in_array($status, ['completed', 'cancelled'], true)) {
            return [false, null];
        }
        $reason = match (true) {
            $sla === 'breached' => 'SLA breached',
            $sla === 'at_risk' => 'SLA at risk',
            $docsPending > 0 => 'Documents to review',
            default => null,
        };

        return [$reason !== null, $reason];
    }

    public static function rows(Advisor $advisor): Collection
    {
        $withAttention = function (array $row): array {
            [$row['needs_attention'], $row['attention_reason']] =
                self::attention($row['status'], $row['sla_status'], $row['documents_pending']);

            return $row;
        };

        $fromEngagements = self::engagements($advisor)->map(function (Engagement $e) use ($advisor, $withAttention) {
            $owner = self::owns($e, $advisor);
            $orders = self::visibleOrders($e, $advisor);

            $documents = $orders->flatMap(fn (ServiceOrder $o) => $o->documents);
            if ($owner) {
                $documents = $documents->merge($e->documents);
            }

            return $withAttention([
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
            ]);
        });

        $fromOrders = self::standaloneOrders($advisor)->map(fn (ServiceOrder $o) => $withAttention([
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
        ]));

        return $fromEngagements->concat($fromOrders)->sortByDesc('created_at')->values();
    }

    public const PER_PAGE = 15;

    private const LIST_STATUSES = ['all', 'pending_payment', 'in_progress', 'completed', 'cancelled'];
    private const LIST_SORTS = ['newest', 'oldest', 'urgency'];
    private const SLA_RANK = ['breached' => 0, 'at_risk' => 1, 'on_track' => 2];

    /**
     * One page of the My Cases list, with search / status filter / sort
     * applied here instead of in the browser: the page only ever receives
     * PER_PAGE rows however many cases the advisor holds.
     *
     * $input is the raw query string (q, status, sort, page) — unknown or
     * malformed values fall back to the defaults rather than erroring, so a
     * stale bookmark still opens.
     *
     * `counts` (per-status pills) and `stats` (summary cards) always describe
     * ALL of the advisor's cases, not the filtered view, same as before.
     *
     * Note: each row's status is a rollup over a case's filings, computed in
     * PHP by rows(), so this still builds every row per visit — only the
     * browser stops carrying them. If an advisor ever holds many thousands of
     * cases, the next step is a stored status column so this can paginate in SQL.
     */
    public static function listing(Advisor $advisor, array $input = []): array
    {
        $rows = self::rows($advisor);

        $q = mb_substr(trim((string) ($input['q'] ?? '')), 0, 100);
        $status = in_array($input['status'] ?? null, self::LIST_STATUSES, true) ? $input['status'] : 'all';
        $sort = in_array($input['sort'] ?? null, self::LIST_SORTS, true) ? $input['sort'] : 'newest';

        $isClosed = fn (array $r) => in_array($r['status'], ['completed', 'cancelled'], true);

        $counts = ['all' => $rows->count()] + $rows->countBy('status')->all();

        $stats = [
            'total' => $rows->count(),
            'in_progress' => $rows->where('status', 'in_progress')->count(),
            'needs_attention' => $rows->reject($isClosed)
                ->filter(fn (array $r) => in_array($r['sla_status'], ['at_risk', 'breached'], true))
                ->count(),
            'completed' => $rows->where('status', 'completed')->count(),
        ];

        $filtered = $rows
            ->when($status !== 'all', fn (Collection $c) => $c->where('status', $status))
            ->when($q !== '', fn (Collection $c) => $c->filter(function (array $r) use ($q) {
                foreach (['reference', 'client_name', 'service_name'] as $field) {
                    if (mb_stripos((string) ($r[$field] ?? ''), $q) !== false) {
                        return true;
                    }
                }

                return false;
            }));

        $sorted = match ($sort) {
            'oldest' => $filtered->sortBy('created_at'),
            // Closed cases sink; among open ones breached -> at risk -> on track,
            // newest first within a tier.
            'urgency' => $filtered->sort(function (array $a, array $b) use ($isClosed) {
                $ra = $isClosed($a) ? 9 : (self::SLA_RANK[$a['sla_status'] ?? 'on_track'] ?? 2);
                $rb = $isClosed($b) ? 9 : (self::SLA_RANK[$b['sla_status'] ?? 'on_track'] ?? 2);

                return $ra <=> $rb ?: $b['created_at'] <=> $a['created_at'];
            }),
            default => $filtered->sortByDesc('created_at'),
        };

        $total = $sorted->count();
        $lastPage = max(1, (int) ceil($total / self::PER_PAGE));
        // A page past the end (a filter just narrowed the list) lands on the last one.
        $page = min($lastPage, max(1, (int) ($input['page'] ?? 1)));

        return [
            'cases' => $sorted->forPage($page, self::PER_PAGE)->values(),
            'pagination' => [
                'current_page' => $page,
                'last_page' => $lastPage,
                'per_page' => self::PER_PAGE,
                'total' => $total,
                'from' => $total === 0 ? 0 : ($page - 1) * self::PER_PAGE + 1,
                'to' => min($total, $page * self::PER_PAGE),
            ],
            'filters' => ['q' => $q, 'status' => $status, 'sort' => $sort],
            'counts' => $counts,
            'stats' => $stats,
        ];
    }
}
