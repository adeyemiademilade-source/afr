<?php

namespace App\Http\Controllers\Client;

use App\Http\Controllers\Controller;
use App\Models\ServiceOrder;
use App\Support\ClientAdvisors;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Client portal landing page. Per the service-order unification (see
 * ServiceOrderController's own note), ServiceOrder is the single table
 * every order type now rolls up through — including business-registration
 * engagements, whose own status/amount/paid are just computed rollups of
 * their serviceOrders (see Engagement::status()). So "order history" here
 * reads straight from ServiceOrder, same as portal.services.index, rather
 * than querying Engagement separately.
 */
class DashboardController extends Controller
{
    public function index(Request $request): Response
    {
        $client = $request->user()->client;
        abort_unless($client, 403, 'No client profile found for this account.');

        $base = ServiceOrder::where('client_id', $client->id);

        $orderStats = [
            'total' => (clone $base)->count(),
            'active' => (clone $base)->whereNotIn('status', ['completed', 'cancelled'])->count(),
            'pending_payment' => (clone $base)->where('paid', false)->whereNull('refunded_at')->whereNotIn('status', ['cancelled'])->count(),
            'completed' => (clone $base)->where('status', 'completed')->count(),
        ];

        $recentOrders = (clone $base)
            ->with(['service:id,name', 'engagement:id,reference'])
            ->latest()
            ->take(5)
            ->get(['id', 'reference', 'engagement_id', 'service_id', 'status', 'amount', 'paid', 'created_at']);

        $grouped = ClientAdvisors::for($client);

        // Compact version of what the full advisor page shows: no bio, and
        // only the first few orders per advisor (the rest are counted and
        // live on that page). Only the first few advisors are sent too.
        $advisors = $grouped['advisors']->map(fn (array $a) => [
            'id' => $a['id'],
            'name' => $a['name'],
            'title' => $a['title'],
            'department' => $a['department'],
            'email' => $a['email'],
            'phone' => $a['phone'],
            'photo_url' => $a['photo_url'],
            'is_primary' => $a['is_primary'],
            'orders_count' => count($a['orders']),
            'orders' => array_map(
                fn (array $o) => [
                    'key' => $o['key'],
                    'title' => $o['title'],
                    'status' => $o['status'],
                    'status_label' => $o['status_label'],
                ],
                array_slice($a['orders'], 0, 3),
            ),
        ]);

        return Inertia::render('client/dashboard', [
            'orderStats' => $orderStats,
            'recentOrders' => $recentOrders,
            'advisors' => $advisors->take(3)->values(),
            'advisors_total' => $advisors->count(),
            'unassigned_orders_count' => $grouped['unassigned']->count(),
        ]);
    }
}
