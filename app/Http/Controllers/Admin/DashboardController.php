<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Advisor;
use App\Models\ComplianceObligation;
use App\Models\Engagement;
use App\Models\Payment;
use App\Models\QuoteRequest;
use App\Models\Client;
use App\Models\Service;
use App\Models\ServiceOrder;
use App\Models\User;
use App\Models\Vendor;
use App\Models\VendorPayment;
use Illuminate\Support\Carbon;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Single-page admin overview — admin-only (see routes/admin.php's
 * role:admin gate on this route; staff/agent/vendor land on their own
 * per-role dashboards instead, which stay on the lightweight
 * Module::accessibleTo() quick-link list). Everything here is a read-only
 * rollup across modules, so it's fine for this to run a handful of
 * lightweight aggregate queries rather than eager-loading full rows.
 */
class DashboardController extends Controller
{
    public function index(): Response
    {
        $now = Carbon::now();
        $startOfMonth = $now->copy()->startOfMonth();
        $startOfLastMonth = $now->copy()->subMonthNoOverflow()->startOfMonth();
        $endOfLastMonth = $now->copy()->subMonthNoOverflow()->endOfMonth();

        return Inertia::render('admin/dashboard', [
            'kpis' => $this->kpis($startOfMonth, $startOfLastMonth, $endOfLastMonth),
            'revenueTrend' => $this->revenueTrend(),
            'ordersByStatus' => $this->ordersByStatus(),
            'revenueByServiceType' => $this->revenueByServiceType(),
            'attention' => $this->attention(),
            'recentOrders' => $this->recentOrders(),
            'recentPayments' => $this->recentPayments(),
            'engagementHealth' => $this->engagementHealth(),
            'vendorHealth' => $this->vendorHealth(),
        ]);
    }

    /**
     * Top-row headline numbers. Revenue is confirmed money only
     * (Payment.status === 'success') — pending/failed/refunded rows
     * deliberately excluded so this can't be read as "money owed".
     */
    private function kpis(Carbon $startOfMonth, Carbon $startOfLastMonth, Carbon $endOfLastMonth): array
    {
        $revenueThisMonth = (float) Payment::where('status', 'success')
            ->where('paid_at', '>=', $startOfMonth)
            ->sum('amount');

        $revenueLastMonth = (float) Payment::where('status', 'success')
            ->whereBetween('paid_at', [$startOfLastMonth, $endOfLastMonth])
            ->sum('amount');

        $revenueGrowthPct = $revenueLastMonth > 0
            ? round((($revenueThisMonth - $revenueLastMonth) / $revenueLastMonth) * 100, 1)
            : ($revenueThisMonth > 0 ? 100.0 : 0.0);

        return [
            'revenue_total' => Payment::netRevenue(),
            'revenue_this_month' => $revenueThisMonth,
            'revenue_growth_pct' => $revenueGrowthPct,
            'clients_total' => Client::count(),
            'clients_new_this_month' => Client::where('created_at', '>=', $startOfMonth)->count(),
            'orders_active' => ServiceOrder::where('status', 'in_progress')->count(),
            'orders_total' => ServiceOrder::count(),
            'quote_requests_pending' => QuoteRequest::where('status', QuoteRequest::STATUS_PENDING)->count(),
        ];
    }

    /** Last 6 calendar months of confirmed revenue, oldest first. */
    private function revenueTrend(): array
    {
        $months = collect(range(5, 0))->map(fn ($i) => Carbon::now()->subMonthsNoOverflow($i));

        return $months->map(function (Carbon $month) {
            $sum = (float) Payment::where('status', 'success')
                ->whereYear('paid_at', $month->year)
                ->whereMonth('paid_at', $month->month)
                ->sum('amount');

            return [
                'label' => $month->format('M'),
                'amount' => $sum,
            ];
        })->values()->all();
    }

    /** Breakdown of every service order by its coarse status. */
    private function ordersByStatus(): array
    {
        $counts = ServiceOrder::selectRaw('status, count(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        $labels = [
            'pending_payment' => 'Pending payment',
            'in_progress' => 'In progress',
            'completed' => 'Completed',
            'cancelled' => 'Cancelled',
        ];

        return collect($labels)->map(fn ($label, $status) => [
            'status' => $status,
            'label' => $label,
            'count' => (int) ($counts[$status] ?? 0),
        ])->values()->all();
    }

    /**
     * Confirmed revenue grouped by the service's ServiceType, top 6 by
     * amount. Joins through services since ServiceOrder only carries
     * service_id, not a denormalized type.
     */
    private function revenueByServiceType(): array
    {
        $rows = ServiceOrder::query()
            ->join('services', 'services.id', '=', 'service_orders.service_id')
            ->join('service_types', 'service_types.id', '=', 'services.service_type_id')
            ->where('service_orders.paid', true)
            ->whereNull('service_orders.deleted_at')
            ->selectRaw('service_types.name as type_name, sum(service_orders.amount) as total, count(*) as orders')
            ->groupBy('service_types.name')
            ->orderByDesc('total')
            ->limit(6)
            ->get();

        return $rows->map(fn ($row) => [
            'name' => $row->type_name,
            'amount' => (float) $row->total,
            'orders' => (int) $row->orders,
        ])->values()->all();
    }

    /** Everything across modules that's currently waiting on admin action. */
    private function attention(): array
    {
        return [
            'compliance_overdue' => ComplianceObligation::where('status', 'overdue')->count(),
            'compliance_due_soon' => ComplianceObligation::where('status', 'due_soon')->count(),
            // Registrations waiting on admin: new ones to pick up, plus
            // vendors mid-review (screening or activation still to do).
            'vendors_pending_verification' => Vendor::whereIn('verification_status', ['pending', 'under_review'])->count(),
            // Only advisors who have actually submitted — a freshly invited
            // one is 'pending' too but there's nothing to review yet.
            // Agent-role accounts nobody has added as an advisor yet — they can
            // sign in but have no profile or work until admin links them.
            'agents_awaiting_setup' => User::where('role', 'agent')
                ->whereNotExists(fn ($q) => $q->from('advisors')->whereColumn('advisors.user_id', 'users.id'))
                ->count(),
            'advisors_pending_verification' => Advisor::where('verification_status', 'pending')->whereNotNull('profile_submitted_at')->count(),
            'quote_requests_pending' => QuoteRequest::where('status', QuoteRequest::STATUS_PENDING)->count(),
            // A refunded order is unpaid too, but nobody is waiting on that
            // payment — it isn't an order to chase.
            'unpaid_orders' => ServiceOrder::where('paid', false)
                ->whereNull('refunded_at')
                ->whereNotIn('status', ['cancelled', 'completed'])
                ->count(),
            'vendor_payments_disputed' => VendorPayment::where('confirmation_status', 'disputed')->count(),
            'engagements_at_risk' => Engagement::whereIn('sla_status', ['at_risk', 'breached'])->count(),
        ];
    }

    private function recentOrders(): array
    {
        return ServiceOrder::query()
            ->with(['client:id,name', 'service:id,name'])
            ->latest()
            ->limit(6)
            ->get()
            ->map(fn (ServiceOrder $order) => [
                'reference' => $order->reference,
                'client' => $order->client?->name,
                'service' => $order->service?->name,
                'status' => $order->status,
                'amount' => (float) $order->amount,
                'paid' => (bool) $order->paid,
                'created_at' => $order->created_at?->toIso8601String(),
            ])->values()->all();
    }

    private function recentPayments(): array
    {
        return Payment::query()
            ->where('status', 'success')
            ->with('client:id,name')
            ->latest('paid_at')
            ->limit(6)
            ->get()
            ->map(fn (Payment $payment) => [
                'reference' => $payment->reference,
                'client' => $payment->client?->name,
                'label' => $payment->payableLabel(),
                'amount' => (float) $payment->amount,
                'type' => $payment->type,
                'provider' => $payment->provider,
                'paid_at' => $payment->paid_at?->toIso8601String(),
            ])->values()->all();
    }

    private function engagementHealth(): array
    {
        return [
            'total' => Engagement::count(),
            'open' => Engagement::open()->count(),
            'on_track' => Engagement::where('sla_status', 'on_track')->count(),
            'at_risk' => Engagement::where('sla_status', 'at_risk')->count(),
            'breached' => Engagement::where('sla_status', 'breached')->count(),
        ];
    }

    private function vendorHealth(): array
    {
        return [
            'total' => Vendor::count(),
            // 'verified' keeps its key (the admin dashboard reads it) but now
            // means status 'active'; 'pending' covers everything still in
            // onboarding.
            'verified' => Vendor::where('verification_status', 'active')->count(),
            'pending' => Vendor::whereIn('verification_status', ['pending', 'under_review'])->count(),
            'suspended' => Vendor::where('verification_status', 'suspended')->count(),
            'active' => Vendor::where('is_active', true)->count(),
        ];
    }
}
