<?php

namespace Tests\Feature\ClientPortal;

use App\Models\Client;
use App\Models\Engagement;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Feature\AdvisorPortal\AdvisorPortalTestCase;

/**
 * My Orders (Client\ServiceOrderController::index()) paginates in the
 * database over a union of engagements and standalone orders, loading only
 * the page being shown.
 */
class MyOrdersPaginationTest extends AdvisorPortalTestCase
{
    public function test_it_pages_across_both_kinds_newest_first(): void
    {
        $client = $this->makeClient();

        // 12 rows, alternating engagement / standalone, one hour apart.
        $expected = [];
        foreach (range(1, 12) as $i) {
            $at = now()->subHours(100 - $i);

            if ($i % 2) {
                $engagement = $this->makeEngagement($client);
                $this->makeOrder(['engagement' => $engagement]);
                Engagement::whereKey($engagement->id)->update(['created_at' => $at]);
                $expected[$i] = 'engagement-' . $engagement->id;
            } else {
                $order = $this->makeOrder(['client_id' => $client->id, 'created_at' => $at]);
                $expected[$i] = 'order-' . $order->id;
            }
        }

        $newestFirst = array_values(array_reverse($expected, true));

        $this->actingAs($client->user)->get(route('portal.services.index'))
            ->assertInertia(fn (Assert $page) => $page
                ->where('orders.total', 12)
                ->where('orders.per_page', 10)
                ->has('orders.data', 10)
                ->where('orders.data.0.key', $newestFirst[0])
                ->where('orders.data.9.key', $newestFirst[9]));

        $this->actingAs($client->user)->get(route('portal.services.index', ['page' => 2]))
            ->assertInertia(fn (Assert $page) => $page
                ->has('orders.data', 2)
                ->where('orders.data.0.key', $newestFirst[10])
                ->where('orders.data.1.key', $newestFirst[11]));
    }

    public function test_a_clients_list_never_includes_another_clients_orders(): void
    {
        $mine = $this->makeClient();
        $theirs = $this->makeClient();

        $this->makeOrder(['client_id' => $mine->id]);
        $this->makeOrder(['client_id' => $theirs->id]);
        $this->makeOrder(['engagement' => $this->makeEngagement($theirs)]);

        $this->actingAs($mine->user)->get(route('portal.services.index'))
            ->assertInertia(fn (Assert $page) => $page->where('orders.total', 1)->has('orders.data', 1));
    }

    public function test_orders_inside_an_engagement_are_not_listed_separately(): void
    {
        $client = $this->makeClient();
        $engagement = $this->makeEngagement($client);
        $this->makeOrder(['engagement' => $engagement]);
        $this->makeOrder(['engagement' => $engagement]);

        $this->actingAs($client->user)->get(route('portal.services.index'))
            ->assertInertia(fn (Assert $page) => $page
                ->where('orders.total', 1)
                ->where('orders.data.0.key', 'engagement-' . $engagement->id)
                ->has('orders.data.0.services', 2));
    }

    public function test_a_page_costs_the_same_however_long_the_history_is(): void
    {
        $client = $this->makeClient();
        $this->seedOrders($client, 12, now());

        // The first request after seeding is cold — shared caches (module
        // permissions, the package/service catalogue) are filled on it, so it
        // costs a few extra queries that have nothing to do with the order
        // list. Warm up, then measure.
        $this->queriesFor($client);
        $before = $this->queriesFor($client);

        // Twenty more, all OLDER — page one still shows the same ten rows.
        $this->seedOrders($client, 20, now()->subYear());

        // Seeding creates services, which clears the shared catalogue cache;
        // the first request afterwards refills it. Warm up again so only the
        // order list's own cost is compared.
        $this->queriesFor($client);

        $this->assertSame($before, $this->queriesFor($client));
    }

    private function seedOrders(Client $client, int $count, $from): void
    {
        foreach (range(1, $count) as $i) {
            $at = $from->copy()->subMinutes($i);

            if ($i % 2) {
                $engagement = $this->makeEngagement($client);
                $this->makeOrder(['engagement' => $engagement]);
                Engagement::whereKey($engagement->id)->update(['created_at' => $at]);
            } else {
                $this->makeOrder(['client_id' => $client->id, 'created_at' => $at]);
            }
        }
    }

    private function queriesFor(Client $client): int
    {
        DB::flushQueryLog();
        DB::enableQueryLog();

        $this->actingAs($client->user)->get(route('portal.services.index'))->assertOk();

        $count = count(DB::getQueryLog());
        DB::disableQueryLog();

        return $count;
    }
}