<?php

namespace App\Support;

use App\Models\Advisor;
use App\Models\Client;
use App\Models\ServiceOrder;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

/**
 * Which advisors are working on a client's account, and which orders each
 * one is handling. Shared by the full advisor page and the dashboard
 * preview so both always agree.
 *
 * Advisors are assigned per order, not just per client: ServiceOrder.advisor_id
 * is what admin tooling actually assigns work from (an Engagement's advisor is
 * copied onto its still-unassigned child orders, but each can be reassigned
 * individually afterwards). So grouping works from service orders, falling
 * back to the parent engagement's advisor when a child order has none.
 */
class ClientAdvisors
{
    /**
     * @return array{advisors: Collection<int, array>, unassigned: Collection<int, array>}
     */
    public static function for(Client $client): array
    {
        $client->loadMissing('advisor.user');

        $engagements = $client->engagements()
            ->with([
                'advisor.user',
                'package:id,name',
                'serviceOrders.service:id,name',
                'serviceOrders.advisor.user',
            ])
            ->latest()
            ->get();

        $standalone = ServiceOrder::where('client_id', $client->id)
            ->whereNull('engagement_id')
            ->with(['service:id,name', 'advisor.user'])
            ->latest()
            ->get();

        // Flat list of [advisor|null, order payload] pairs, grouped afterwards.
        $entries = collect();

        foreach ($engagements as $engagement) {
            $packageName = $engagement->package?->name ?? 'Business registration';
            $link = ['route' => 'portal.business-registration.show', 'id' => $engagement->id];

            if ($engagement->serviceOrders->isEmpty()) {
                // A package with no child orders yet still belongs to its advisor.
                $entries->push([$engagement->advisor, [
                    'key' => 'engagement-' . $engagement->id,
                    'title' => $packageName,
                    'reference' => $engagement->reference,
                    'package' => null,
                    'status' => $engagement->status,
                    'link' => $link,
                ]]);

                continue;
            }

            foreach ($engagement->serviceOrders as $order) {
                $entries->push([$order->advisor ?? $engagement->advisor, [
                    'key' => 'service-order-' . $order->id,
                    'title' => $order->service?->name ?? 'Service',
                    'reference' => $order->reference,
                    'package' => $packageName,
                    'status' => $order->status,
                    'link' => $link,
                ]]);
            }
        }

        foreach ($standalone as $order) {
            $entries->push([$order->advisor, [
                'key' => 'service-order-' . $order->id,
                'title' => $order->service?->name ?? 'Service',
                'reference' => $order->reference,
                'package' => null,
                'status' => $order->status,
                'link' => ['route' => 'portal.services.show', 'id' => $order->id],
            ]]);
        }

        $primaryId = $client->advisor_id;

        $advisors = $entries
            ->filter(fn (array $e) => $e[0] !== null)
            ->groupBy(fn (array $e) => $e[0]->id)
            ->map(fn ($group) => self::advisorPayload(
                $group->first()[0],
                $group->pluck(1)->values()->all(),
                $primaryId,
            ));

        // The client's own advisor is always listed, even before any order
        // has been routed to them.
        if ($client->advisor && ! $advisors->has($client->advisor->id)) {
            $advisors->put($client->advisor->id, self::advisorPayload($client->advisor, [], $primaryId));
        }

        $advisors = $advisors
            ->sortBy([
                fn ($a, $b) => $b['is_primary'] <=> $a['is_primary'],
                fn ($a, $b) => count($b['orders']) <=> count($a['orders']),
                fn ($a, $b) => strcmp($a['name'], $b['name']),
            ])
            ->values();

        return [
            'advisors' => $advisors,
            // Orders nobody has been assigned to yet.
            'unassigned' => $entries
                ->filter(fn (array $e) => $e[0] === null)
                ->pluck(1)
                ->values(),
        ];
    }

    /**
     * Client-safe advisor shape — explicit array so nothing internal
     * (verification notes, capacity, last_seen_at) reaches the browser.
     */
    private static function advisorPayload(Advisor $advisor, array $orders, ?int $primaryId): array
    {
        return [
            'id' => $advisor->id,
            'name' => $advisor->user?->name ?? 'DASFORMATION advisor',
            'title' => $advisor->title,
            'department' => $advisor->department,
            'email' => $advisor->user?->email,
            'phone' => $advisor->user?->phone,
            'bio' => $advisor->bio,
            'photo_url' => $advisor->photo_url,
            'is_primary' => $advisor->id === $primaryId,
            'orders' => array_map(
                fn (array $o) => $o + ['status_label' => Str::headline((string) $o['status'])],
                $orders,
            ),
        ];
    }
}
