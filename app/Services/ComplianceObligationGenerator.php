<?php

namespace App\Services;

use App\Models\ComplianceObligation;
use App\Models\ServiceOrder;
use Illuminate\Support\Carbon;

/**
 * Creates ComplianceObligation rows off real Nigerian CAC/FIRS statutory
 * deadlines. Two entry points:
 *
 * - generateFor(ServiceOrder $order): called when a qualifying order
 *   completes (see ServiceOrder::booted()) — creates the FIRST cycle's
 *   obligation.
 * - generateNextCycle(ComplianceObligation $obligation): called when a
 *   recurring obligation is marked done (see
 *   Admin\ComplianceObligationController::markDone()) — creates the NEXT
 *   cycle's obligation. Monthly (VAT, PAYE), annual (returns), and
 *   multi-year (trademark) recurrence all work the same way: each
 *   completed cycle spawns the next one, no scheduled job needed.
 *
 * MAPPING RULES — sourced against cac.gov.ng / firs.gov.ng and CAMA 2020
 * where cited below, using the real Service slugs from ServiceSeeder.php.
 * Name Reservation and TIN Registration are deliberately left OUT — a
 * name reservation is a one-off hold with no recurring filing, and TIN
 * registration itself has no recurring obligation distinct from VAT
 * (which is mapped). Anything genuinely uncertain is flagged inline
 * rather than stated as fact — verify before relying on it for real
 * deadlines.
 */
class ComplianceObligationGenerator
{
    /**
     * service.slug => [
     *   type: the ComplianceObligation type this rule produces,
     *   first_due: fn(Carbon $completedAt): Carbon — due date of the
     *     FIRST cycle, computed from the order's completion date,
     *   next_due: fn(Carbon $previousDueDate): Carbon — due date of the
     *     cycle after $previousDueDate, computed from the PRIOR due
     *     date (not from "now") so a late mark-done doesn't shift the
     *     whole schedule.
     * ]
     */
    protected static ?array $rules = null;

    /**
     * Lazily builds and caches the rule table. Closures can't appear in a
     * static property's default value (PHP requires that to be a constant
     * expression), so the array is assembled here on first use instead of
     * as a property initializer.
     */
    protected static function rules(): array
    {
        return self::$rules ??= [
        /**
         * CAMA 2020 s.822(1) / CAC: Business Names file annual returns
         * once per calendar year, exempt in the year of registration —
         * i.e. starting the year AFTER — with a FIXED 30 June deadline,
         * not a rolling anniversary of completion. Source: cac.gov.ng.
         */
        'business-name-registration-filing' => [
            'type' => 'annual_returns',
            'first_due' => fn (Carbon $completedAt) => Carbon::create($completedAt->year + 1, 6, 30),
            'next_due' => fn (Carbon $previousDueDate) => $previousDueDate->copy()->addYear(),
        ],

        /**
         * CAC: Private Ltd companies file within 42 days of their AGM,
         * but the FIRST return isn't due until 18 months post-
         * incorporation. We don't track AGM dates, so subsequent cycles
         * approximate "the same date, one year later" rather than the
         * real 42-days-post-AGM rule — an approximation, not exact.
         * Source: cac.gov.ng.
         */
        'private-ltd-incorporation-filing' => [
            'type' => 'annual_returns',
            'first_due' => fn (Carbon $completedAt) => $completedAt->copy()->addMonths(18),
            'next_due' => fn (Carbon $previousDueDate) => $previousDueDate->copy()->addYear(),
        ],

        /**
         * CAC treats PLCs the same as Private Ltd for annual-return
         * purposes (42 days post-AGM, 18-month first-return exception)
         * — same rule, same approximation caveat as above.
         */
        'plc-incorporation-filing' => [
            'type' => 'annual_returns',
            'first_due' => fn (Carbon $completedAt) => $completedAt->copy()->addMonths(18),
            'next_due' => fn (Carbon $previousDueDate) => $previousDueDate->copy()->addYear(),
        ],

        /**
         * CAMA 2020: an LLP files annual returns within 60 days of its
         * financial year close, and that close is genuinely set by the
         * partnership agreement — not always calendar-year. Uses the
         * client's own financial_year_end_month/day (see Client::
         * financialYearEndInYear()), falling back to 31 December only
         * when a client hasn't set one. Matches the "exempt in year of
         * registration" pattern used for other entity types — assumes
         * the first return covers the FIRST FULL financial year after
         * registration, not the registration year itself.
         */
        'llp-registration-filing' => [
            'type' => 'annual_returns',
            'first_due' => fn (Carbon $completedAt, ServiceOrder $order) => $order->client
                ->financialYearEndInYear($completedAt->year + 1)
                ->addDays(60),
            'next_due' => fn (Carbon $previousDueDate) => $previousDueDate->copy()->addYear(),
        ],

        /**
         * CAC / CAMA 2020 (per PWC's compliance summary): the financial
         * year for Incorporated Trustees is statutorily FIXED at 1
         * January–31 December, regardless of a client's own general FYE
         * — so this deliberately does NOT read Client::
         * financial_year_end_* the way the LLP rule above does. Annual
         * returns are filed with audited accounts in a 30 June–31 Dec
         * window, technically within 30 days of the AGM; we don't track
         * AGM dates, so this uses the END of that window (31 Dec of the
         * year after registration) as a conservative approximation —
         * the real due date could be considerably earlier.
         */
        'incorporated-trustees-registration-filing' => [
            'type' => 'annual_returns',
            'first_due' => fn (Carbon $completedAt, ServiceOrder $order) => Carbon::create($completedAt->year + 1, 12, 31),
            'next_due' => fn (Carbon $previousDueDate) => $previousDueDate->copy()->addYear(),
        ],

        /**
         * Trademarks Registry / Trade Marks Act s.23(1): initial term is
         * 7 years from registration, renewable every 14 years
         * thereafter. No dedicated ComplianceObligation `type` exists
         * for this (the enum has annual_returns/vat_return/
         * paye_remittance/tcc_renewal/other) — using 'other' since none
         * of the specific types fit. Renewal applications are meant to
         * be filed ~3 months before expiry, not exactly on it; this
         * generates the expiry date itself, not the earlier filing
         * window — adjust due_in logic if you want the reminder to land
         * 3 months earlier instead.
         */
        'trademark-registration-filing' => [
            'type' => 'other',
            'first_due' => fn (Carbon $completedAt) => $completedAt->copy()->addYears(7),
            'next_due' => fn (Carbon $previousDueDate) => $previousDueDate->copy()->addYears(14),
        ],

        /**
         * FIRS: Tax Clearance Certificates are renewed annually,
         * effectively tied to the same CIT filing cycle as annual
         * returns (30 June for a December fiscal year-end). Treating it
         * as parallel to annual_returns' first-year exemption pattern —
         * this is a simplification, not a citation to a specific TCC-
         * only statutory deadline.
         */
        'tax-clearance-certificate-processing' => [
            'type' => 'tcc_renewal',
            'first_due' => fn (Carbon $completedAt) => Carbon::create($completedAt->year + 1, 6, 30),
            'next_due' => fn (Carbon $previousDueDate) => $previousDueDate->copy()->addYear(),
        ],

        /**
         * FIRS: VAT returns are monthly, due the 21st of the month
         * following the transaction month. Genuinely recurring — see
         * generateNextCycle().
         */
        'vat-registration' => [
            'type' => 'vat_return',
            'first_due' => fn (Carbon $completedAt) => $completedAt->copy()->addMonthNoOverflow()->startOfMonth()->addDays(20),
            'next_due' => fn (Carbon $previousDueDate) => $previousDueDate->copy()->addMonthNoOverflow(),
        ],

        /**
         * FIRS/State IRS: PAYE deducted from salaries must be remitted
         * by the 10th of the following month. Mapped to "Payroll &
         * Statutory Deduction" (accounting) rather than any CAC
         * registration service, since PAYE remittance is an ongoing
         * payroll obligation, not something a one-off registration
         * filing produces.
         */
        'payroll-statutory-deduction' => [
            'type' => 'paye_remittance',
            'first_due' => fn (Carbon $completedAt) => $completedAt->copy()->addMonthNoOverflow()->startOfMonth()->addDays(9),
            'next_due' => fn (Carbon $previousDueDate) => $previousDueDate->copy()->addMonthNoOverflow(),
        ],
        ];
    }

    /**
     * Creates the FIRST cycle's obligation for a newly-completed order.
     * Idempotent on (service_order_id, type) — a ServiceOrder that
     * transitions to "completed" more than once won't stack up
     * duplicate first cycles.
     */
    public static function generateFor(ServiceOrder $order): void
    {
        $slug = $order->service?->slug;

        $rules = self::rules();

        if (! $slug || ! isset($rules[$slug])) {
            return;
        }

        $rule = $rules[$slug];
        $dueDate = ($rule['first_due'])(Carbon::now());

        ComplianceObligation::firstOrCreate(
            [
                'service_order_id' => $order->id,
                'type' => $rule['type'],
            ],
            [
                'client_id' => $order->client_id,
                'engagement_id' => $order->engagement_id,
                'due_date' => $dueDate->toDateString(),
                'status' => 'upcoming',
            ]
        );
    }

    /**
     * Creates the NEXT cycle's obligation once a recurring one is marked
     * done. No-op for obligations with no service_order_id (created
     * manually — there's no rule to chain from) or whose order's service
     * isn't in $rules. Idempotent on (service_order_id, type, due_date),
     * since a service_order_id + type pair now has one row per cycle
     * rather than a single row overall.
     */
    public static function generateNextCycle(ComplianceObligation $obligation): void
    {
        if (! $obligation->service_order_id) {
            return;
        }

        $order = ServiceOrder::with('service')->find($obligation->service_order_id);
        $slug = $order?->service?->slug;

        $rules = self::rules();

        if (! $slug || ! isset($rules[$slug])) {
            return;
        }

        $rule = $rules[$slug];

        // Guards against a stale row from before a rule's `type` changed.
        if ($rule['type'] !== $obligation->type) {
            return;
        }

        $nextDueDate = ($rule['next_due'])(Carbon::parse($obligation->due_date));

        ComplianceObligation::firstOrCreate(
            [
                'service_order_id' => $order->id,
                'type' => $rule['type'],
                'due_date' => $nextDueDate->toDateString(),
            ],
            [
                'client_id' => $order->client_id,
                'engagement_id' => $order->engagement_id,
                'status' => 'upcoming',
            ]
        );
    }
}