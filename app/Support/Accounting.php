<?php

namespace App\Support;

use App\Models\CacNameSearch;
use App\Models\Expense;
use App\Models\JobAssignment;
use App\Models\KycVerification;
use App\Models\Payment;
use App\Models\ServiceOrder;
use App\Models\VendorPayment;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;

/**
 * The books, read straight from the tables that already hold the money:
 *
 *   in   payments          (client payments, status success/refunded)
 *   out  payments          (refunds handed back to clients)
 *   out  vendor_payments   (disbursements against approved vendor invoices)
 *   out  expenses          (operating costs — the one table this module adds)
 *
 * Everything is on a CASH basis: a figure belongs to the day the money
 * actually moved (paid_at / refunded_at / expense_date), not the day the
 * order was placed. Receivables and payables are the only point-in-time
 * (accrual-style) figures and are reported separately, as of today.
 *
 * Nothing here writes; there is no second copy of any payment to drift out
 * of step with the source tables.
 */
class Accounting
{
    public const TYPES = ['income', 'refund', 'vendor', 'expense'];

    /** Expense category of the name-search API charges read from cac_name_searches.cost (not a hand-picked Expense category). */
    public const API_CATEGORY = 'api_charges';

    public const API_CATEGORY_LABEL = 'API & verification charges';

    public CarbonImmutable $from;

    public CarbonImmutable $to;

    public function __construct(CarbonImmutable $from, CarbonImmutable $to)
    {
        if ($from->gt($to)) {
            [$from, $to] = [$to, $from];
        }

        $this->from = $from->startOfDay();
        $this->to = $to->endOfDay();
    }

    /** Defaults to the current year so far; unparseable dates fall back to that too. */
    public static function fromRequest(mixed $from, mixed $to): self
    {
        $today = CarbonImmutable::today();

        // Query-string input: could be missing, or an array (?from[]=x).
        $parse = function (mixed $value, CarbonImmutable $default): CarbonImmutable {
            if (! is_string($value) || ! preg_match('/^\d{4}-\d{2}-\d{2}$/', $value)) {
                return $default;
            }

            try {
                return CarbonImmutable::createFromFormat('!Y-m-d', $value) ?: $default;
            } catch (\Throwable) {
                return $default;
            }
        };

        return new self($parse($from, $today->startOfYear()), $parse($to, $today));
    }

    /**
     * Every money movement in the range, newest first.
     *
     * @return Collection<int, array<string, mixed>>
     */
    public function entries(mixed $type = null): Collection
    {
        $entries = collect()
            ->concat($this->incomeEntries())
            ->concat($this->refundEntries())
            ->concat($this->vendorEntries())
            ->concat($this->expenseEntries())
            ->concat($this->apiCostEntries())
            ->concat($this->kycCostEntries());

        if (is_string($type) && in_array($type, self::TYPES, true)) {
            $entries = $entries->where('type', $type);
        }

        return $entries
            ->sort(fn (array $a, array $b) => [$b['ts'], $b['reference']] <=> [$a['ts'], $a['reference']])
            ->values();
    }

    /**
     * Headline numbers, the month-by-month trend, the expense breakdown and
     * the open receivables/payables.
     *
     * @return array<string, mixed>
     */
    public function summary(): array
    {
        $entries = $this->entries();

        $sum = fn (string $type) => round((float) $entries->where('type', $type)->sum('amount'), 2);

        $gross = $sum('income');
        $refunds = $sum('refund');
        $vendor = $sum('vendor');
        $expenses = $sum('expense');

        $netIncome = round($gross - $refunds, 2);
        $costs = round($vendor + $expenses, 2);
        $profit = round($netIncome - $costs, 2);

        return [
            'range' => [
                'from' => $this->from->toDateString(),
                'to' => $this->to->toDateString(),
            ],
            'totals' => [
                'gross_income' => $gross,
                'refunds' => $refunds,
                'net_income' => $netIncome,
                'vendor_costs' => $vendor,
                'expenses' => $expenses,
                'total_costs' => $costs,
                'net_profit' => $profit,
                // Share of net income kept as profit; null when nothing came in.
                'margin' => $netIncome > 0 ? round($profit / $netIncome * 100, 1) : null,
            ],
            'counts' => [
                'income' => $entries->where('type', 'income')->count(),
                'refund' => $entries->where('type', 'refund')->count(),
                'vendor' => $entries->where('type', 'vendor')->count(),
                'expense' => $entries->where('type', 'expense')->count(),
                'disputed_vendor_payments' => $entries->where('flag', 'disputed')->count(),
            ],
            'series' => $this->series($entries),
            'expense_categories' => $this->expenseCategories($entries, $expenses),
            'receivables' => $this->receivables(),
            'payables' => $this->payables(),
        ];
    }

    /**
     * Unpaid orders still on the books: not paid, not refunded, not
     * cancelled, and carrying a price (a quote-only ₦0 line owes nothing).
     * Point-in-time — ignores the date range on purpose.
     *
     * @return array{amount: float, count: int}
     */
    public function receivables(): array
    {
        $query = ServiceOrder::query()
            ->where('paid', false)
            ->whereNull('refunded_at')
            ->where('status', '!=', 'cancelled')
            ->where('amount', '>', 0);

        return [
            'amount' => round((float) (clone $query)->sum('amount'), 2),
            'count' => (clone $query)->count(),
        ];
    }

    /**
     * Approved vendor invoices not yet fully paid out. Point-in-time.
     *
     * @return array{amount: float, count: int}
     */
    public function payables(): array
    {
        $outstanding = JobAssignment::query()
            ->where('quote_status', 'approved')
            ->withSum('payments', 'amount')
            ->get()
            ->map(fn (JobAssignment $job) => max(0, (float) $job->quoted_amount - (float) ($job->payments_sum_amount ?? 0)))
            ->filter(fn (float $amount) => $amount > 0);

        return [
            'amount' => round($outstanding->sum(), 2),
            'count' => $outstanding->count(),
        ];
    }

    // ---- entry builders --------------------------------------------------

    /** Money received from clients. A later refund does not erase it — it shows up as its own "refund" entry on the day it was returned. */
    private function incomeEntries(): Collection
    {
        return Payment::query()
            ->with(['client:id,name', 'payable'])
            ->whereIn('status', ['success', 'refunded'])
            ->where('type', '!=', 'refund')
            ->where(fn ($q) => $this->within($q, 'paid_at', 'created_at'))
            ->get()
            ->map(fn (Payment $p) => $this->paymentEntry($p, 'income', $p->paid_at ?? $p->created_at));
    }

    /**
     * Money handed back to clients: payments marked refunded (dated by when
     * they were refunded), plus any payment recorded by hand with type
     * "refund" (dated by when it was recorded as paid).
     */
    private function refundEntries(): Collection
    {
        $refunded = Payment::query()
            ->with(['client:id,name', 'payable'])
            ->where('status', 'refunded')
            ->where('type', '!=', 'refund')
            ->where(fn ($q) => $this->within($q, 'refunded_at', 'updated_at'))
            ->get()
            ->map(fn (Payment $p) => $this->paymentEntry($p, 'refund', $p->refunded_at ?? $p->updated_at));

        $manual = Payment::query()
            ->with(['client:id,name', 'payable'])
            ->whereIn('status', ['success', 'refunded'])
            ->where('type', 'refund')
            ->where(fn ($q) => $this->within($q, 'paid_at', 'created_at'))
            ->get()
            ->map(fn (Payment $p) => $this->paymentEntry($p, 'refund', $p->paid_at ?? $p->created_at));

        return $refunded->concat($manual);
    }

    private function vendorEntries(): Collection
    {
        return VendorPayment::query()
            ->with('vendor:id,name')
            ->whereBetween('paid_at', [$this->from, $this->to])
            ->get()
            ->map(fn (VendorPayment $p) => [
                'source' => 'vendor_payment',
                'source_id' => $p->id,
                'type' => 'vendor',
                'direction' => 'out',
                'ts' => $p->paid_at->getTimestamp(),
                'date' => $p->paid_at->toDateString(),
                'reference' => $p->reference,
                'description' => 'Vendor payout' . ($p->note ? ' — ' . $p->note : ''),
                'party' => $p->vendor?->name,
                'method' => $p->method,
                'amount' => round((float) $p->amount, 2),
                // A payout the vendor says never arrived still counts as
                // money out until it is sorted — flagged so it isn't missed.
                'flag' => $p->confirmation_status === 'disputed' ? 'disputed' : null,
            ]);
    }

    private function expenseEntries(): Collection
    {
        return Expense::query()
            ->with('vendor:id,name')
            // Full-day bounds: the date cast stores midnight, so a bare 'Y-m-d' upper bound would drop the last day.
            ->whereBetween('expense_date', [$this->from, $this->to])
            ->get()
            ->map(fn (Expense $e) => [
                'source' => 'expense',
                'source_id' => $e->id,
                'type' => 'expense',
                'direction' => 'out',
                'ts' => $e->expense_date->startOfDay()->getTimestamp(),
                'date' => $e->expense_date->toDateString(),
                'reference' => $e->reference,
                'description' => $e->description,
                'party' => $e->vendor?->name ?? $e->payee,
                'method' => $e->method,
                'amount' => round((float) $e->amount, 2),
                'category' => $e->category,
                'flag' => null,
            ]);
    }

    /**
     * What the CAC name-search API calls cost (cac_name_searches.cost), one
     * expense entry per provider per day so the ledger isn't one line per
     * search. Each links back to that day's searches in the admin.
     */
    private function apiCostEntries(): Collection
    {
        return CacNameSearch::query()
            ->where('cost', '>', 0)
            ->whereBetween('created_at', [$this->from, $this->to])
            ->selectRaw('date(created_at) as day, provider, count(*) as calls, sum(cost) as total')
            ->groupBy('day', 'provider')
            ->get()
            ->map(function ($row) {
                $day = CarbonImmutable::parse($row->day);
                $label = CacNameSearch::providerLabel($row->provider);
                $calls = (int) $row->calls;

                return [
                    'source' => 'cac_name_search',
                    'source_id' => $row->day.'-'.($row->provider ?: 'unknown'),
                    'type' => 'expense',
                    'direction' => 'out',
                    'ts' => $day->startOfDay()->getTimestamp(),
                    'date' => $day->toDateString(),
                    'reference' => sprintf('API-%s-%s', $day->format('Ymd'), strtoupper($row->provider ?: 'NA')),
                    'description' => sprintf('CAC name-search API calls — %s (%d %s)', $label, $calls, $calls === 1 ? 'call' : 'calls'),
                    'party' => $label,
                    'method' => 'api',
                    'amount' => round((float) $row->total, 2),
                    'category' => self::API_CATEGORY,
                    'flag' => null,
                    'href' => route('admin.cac-name-searches.index', array_filter([
                        'from' => $day->toDateString(),
                        'to' => $day->toDateString(),
                        'provider' => $row->provider,
                    ])),
                ];
            });
    }

    /**
     * What successful BVN / NIN API calls cost (kyc_verifications.cost), one
     * expense entry per type per day, same shape as the name-search charges.
     */
    private function kycCostEntries(): Collection
    {
        return KycVerification::query()
            ->where('cost', '>', 0)
            ->whereBetween('created_at', [$this->from, $this->to])
            ->selectRaw('date(created_at) as day, type, count(*) as calls, sum(cost) as total')
            ->groupBy('day', 'type')
            ->get()
            ->map(function ($row) {
                $day = CarbonImmutable::parse($row->day);
                $label = KycVerification::label($row->type);
                $calls = (int) $row->calls;

                return [
                    'source' => 'kyc_verification',
                    'source_id' => $row->day.'-'.$row->type,
                    'type' => 'expense',
                    'direction' => 'out',
                    'ts' => $day->startOfDay()->getTimestamp(),
                    'date' => $day->toDateString(),
                    'reference' => sprintf('KYC-%s-%s', $day->format('Ymd'), strtoupper($row->type)),
                    'description' => sprintf('%s lookups via Interswitch (%d %s)', $label, $calls, $calls === 1 ? 'call' : 'calls'),
                    'party' => 'Interswitch',
                    'method' => 'api',
                    'amount' => round((float) $row->total, 2),
                    'category' => self::API_CATEGORY,
                    'flag' => null,
                    'href' => route('admin.kyc-verifications.index', [
                        'type' => $row->type,
                        'from' => $day->toDateString(),
                        'to' => $day->toDateString(),
                    ]),
                ];
            });
    }

    private function paymentEntry(Payment $p, string $type, $at): array
    {
        $for = $p->payable?->reference;

        return [
            'source' => 'payment',
            'source_id' => $p->id,
            'type' => $type,
            'direction' => $type === 'income' ? 'in' : 'out',
            'ts' => $at->getTimestamp(),
            'date' => $at->toDateString(),
            'reference' => $p->reference,
            'description' => ($type === 'income' ? 'Client payment' : 'Refund') . ($for ? " for {$for}" : ''),
            'party' => $p->client?->name,
            'method' => $p->provider,
            'amount' => round((float) $p->amount, 2),
            'flag' => null,
        ];
    }

    /** `col` in range, or — for rows where it was never stamped — `fallback` in range. */
    private function within($query, string $column, string $fallback): void
    {
        $query->whereBetween($column, [$this->from, $this->to])
            ->orWhere(fn ($null) => $null->whereNull($column)->whereBetween($fallback, [$this->from, $this->to]));
    }

    // ---- aggregates ------------------------------------------------------

    /**
     * Month-by-month net income, costs and profit. Capped at the last 24
     * months of the range so an "all time" view stays readable.
     *
     * @return array<int, array<string, mixed>>
     */
    private function series(Collection $entries): array
    {
        $start = $this->to->startOfMonth()->subMonths(23);
        $start = $this->from->startOfMonth()->gt($start) ? $this->from->startOfMonth() : $start;

        $months = [];
        for ($m = $start; $m->lte($this->to); $m = $m->addMonth()) {
            $months[$m->format('Y-m')] = [
                'month' => $m->format('Y-m'),
                'label' => $m->format('M y'),
                'income' => 0.0,
                'costs' => 0.0,
            ];
        }

        foreach ($entries as $entry) {
            $key = substr($entry['date'], 0, 7);

            if (! isset($months[$key])) {
                continue;
            }

            match ($entry['type']) {
                'income' => $months[$key]['income'] += $entry['amount'],
                'refund' => $months[$key]['income'] -= $entry['amount'],
                default => $months[$key]['costs'] += $entry['amount'],
            };
        }

        return collect($months)->map(fn (array $m) => [
            'month' => $m['month'],
            'label' => $m['label'],
            'income' => round($m['income'], 2),
            'costs' => round($m['costs'], 2),
            'profit' => round($m['income'] - $m['costs'], 2),
        ])->values()->all();
    }

    /** @return array<int, array{category: string, label: string, amount: float, share: float}> */
    private function expenseCategories(Collection $entries, float $total): array
    {
        $labels = Expense::CATEGORIES + [self::API_CATEGORY => self::API_CATEGORY_LABEL];

        return $entries->where('type', 'expense')
            ->groupBy('category')
            ->map(fn (Collection $rows, string $category) => [
                'category' => $category,
                'label' => $labels[$category] ?? ucfirst($category),
                'amount' => round((float) $rows->sum('amount'), 2),
                'share' => $total > 0 ? round($rows->sum('amount') / $total * 100, 1) : 0.0,
            ])
            ->sortByDesc('amount')
            ->values()
            ->all();
    }
}
