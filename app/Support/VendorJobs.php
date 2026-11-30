<?php

namespace App\Support;

use App\Models\Engagement;
use App\Models\JobAssignment;
use App\Models\ServiceOrder;
use App\Models\Vendor;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

/**
 * Everything a vendor is working on, in one place — shared by the vendor
 * dashboard, My Jobs and My Payments so all three always agree. This is
 * the vendor-side twin of App\Support\AdvisorCases.
 *
 * Scope is strictly $vendor->jobAssignments(): a vendor can never see
 * another vendor's jobs, and only ever the columns mapped in row().
 */
class VendorJobs
{
    public const PER_PAGE = 15;

    private const LIST_STATUSES = ['all', 'pending', 'in_progress', 'on_hold', 'completed'];
    private const LIST_SORTS = ['newest', 'oldest', 'action'];

    /** What the vendor has to do next, most urgent first. */
    private const ACTION_RANK = [
        // A new assignment waiting on the vendor's accept/decline comes
        // before everything else — nothing else can happen until they answer.
        'respond' => -1,
        'invoice_returned' => 0,
        'confirm_payment' => 1,
        'invoice_needed' => 2,
        'not_started' => 3,
    ];

    /**
     * One normalised row per job, newest first.
     * `url` is built server-side so pages never depend on ziggy.js.
     */
    public static function rows(Vendor $vendor): Collection
    {
        return $vendor->jobAssignments()
            ->with([
                'assignable' => function ($morphTo) {
                    $morphTo->constrain([
                        Engagement::class => fn ($q) => $q->with(['client:id,name', 'package:id,name']),
                        ServiceOrder::class => fn ($q) => $q->with(['client:id,name', 'service:id,name']),
                    ]);
                },
                'payments:id,job_assignment_id,amount,confirmation_status',
            ])
            ->latest()
            ->get()
            ->map(fn (JobAssignment $job) => self::row($job))
            ->values();
    }

    private static function row(JobAssignment $job): array
    {
        $target = $job->assignable;

        [$typeLabel, $reference, $serviceName] = match (true) {
            $target instanceof Engagement => ['Business Registration', $target->reference, $target->package?->name],
            $target instanceof ServiceOrder => ['Service Order', $target->reference, $target->service?->name],
            default => [Str::headline(class_basename((string) $job->assignable_type)), null, null],
        };

        $invoiceStatus = $job->quote_status ?: 'draft';
        $quoted = $job->quoted_amount !== null ? (float) $job->quoted_amount : null;
        $paid = (float) $job->payments->sum('amount');
        $toConfirm = $job->payments->where('confirmation_status', 'pending')->count();

        $acceptance = $job->acceptance_status ?: 'accepted';
        $invoiceNeeded = $acceptance === 'accepted' && $invoiceStatus === 'draft' && in_array($job->status, ['in_progress', 'completed'], true);

        $action = match (true) {
            // Awaiting the vendor's accept/decline. A declined job is the
            // admin's problem (reassign), so it asks nothing of the vendor.
            $acceptance === 'pending' => 'respond',
            $acceptance === 'declined' => null,
            $invoiceStatus === 'returned' => 'invoice_returned',
            $toConfirm > 0 => 'confirm_payment',
            $invoiceNeeded => 'invoice_needed',
            $job->status === 'pending' => 'not_started',
            default => null,
        };

        return [
            'key' => 'job-' . $job->id,
            'id' => $job->id,
            'url' => route('admin.vendor.jobs.show', $job->id),
            'reference' => $reference ?? 'Job #' . $job->id,
            'type_label' => $typeLabel,
            'client_name' => $target?->client?->name,
            'service_name' => $serviceName,
            'status' => $job->status,
            'invoice_status' => $invoiceStatus,
            'quoted_amount' => $quoted,
            'amount_paid' => $paid,
            'outstanding' => $invoiceStatus === 'approved' && $quoted !== null ? max(0, $quoted - $paid) : null,
            'payments_to_confirm' => $toConfirm,
            'invoice_needed' => $invoiceNeeded,
            'acceptance_status' => $acceptance,
            'due_at' => $job->due_at?->toDateString(),
            'action' => $action,
            'needs_attention' => $action !== null,
            'attention_reason' => match ($action) {
                'respond' => 'Accept or decline',
                'invoice_returned' => 'Invoice returned',
                'confirm_payment' => 'Confirm payment',
                'invoice_needed' => 'Invoice needed',
                'not_started' => 'Not started',
                default => null,
            },
            'created_at' => $job->created_at,
        ];
    }

    /** Money roll-up over a set of rows (dashboard + My Payments). */
    public static function totals(Collection $rows): array
    {
        $approved = $rows->where('invoice_status', 'approved');
        $submitted = $rows->where('invoice_status', 'submitted');

        return [
            'in_review_count' => $submitted->count(),
            'in_review_amount' => (float) $submitted->sum('quoted_amount'),
            'invoiced_amount' => (float) $approved->sum('quoted_amount'),
            'paid_amount' => (float) $rows->sum('amount_paid'),
            'outstanding_amount' => (float) $approved->sum('outstanding'),
        ];
    }

    /**
     * One page of the My Jobs list, with search / status filter / sort
     * applied on the server. Unknown values fall back to defaults so a
     * stale bookmark still opens. `counts` and `stats` always describe ALL
     * of the vendor's jobs, not the filtered view.
     */
    public static function listing(Vendor $vendor, array $input = []): array
    {
        $rows = self::rows($vendor);

        $rawQ = $input['q'] ?? '';
        $q = mb_substr(trim(is_scalar($rawQ) ? (string) $rawQ : ''), 0, 100);
        $status = in_array($input['status'] ?? null, self::LIST_STATUSES, true) ? $input['status'] : 'all';
        $sort = in_array($input['sort'] ?? null, self::LIST_SORTS, true) ? $input['sort'] : 'newest';

        $counts = ['all' => $rows->count()] + $rows->countBy('status')->all();

        $stats = [
            'total' => $rows->count(),
            'in_progress' => $rows->where('status', 'in_progress')->count(),
            'needs_attention' => $rows->filter(fn (array $r) => $r['action'] !== null)->count(),
            'to_respond' => $rows->where('action', 'respond')->count(),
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

        $rank = fn (array $r) => $r['action'] !== null
            ? self::ACTION_RANK[$r['action']]
            : ($r['status'] === 'completed' ? 9 : 5);

        $sorted = match ($sort) {
            'oldest' => $filtered->sortBy('created_at'),
            // Things waiting on the vendor first, finished work last.
            'action' => $filtered->sort(fn (array $a, array $b) => $rank($a) <=> $rank($b) ?: $b['created_at'] <=> $a['created_at']),
            default => $filtered->sortByDesc('created_at'),
        };

        $total = $sorted->count();
        $lastPage = max(1, (int) ceil($total / self::PER_PAGE));
        $page = min($lastPage, max(1, (int) ($input['page'] ?? 1)));

        return [
            'jobs' => $sorted->forPage($page, self::PER_PAGE)->values(),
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
