<?php

namespace Tests\Feature\ClientPortal;

use App\Models\Engagement;
use App\Models\Payment;
use App\Models\Service;
use App\Models\ServiceOrder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Http;
use Tests\Feature\AdvisorPortal\AdvisorPortalTestCase;

/**
 * Client\CartController::checkout() must not leave a new unpaid order behind
 * on every click: the same cart reuses its unpaid order, and older unpaid
 * orders nobody tried to pay are cancelled — but never one that has a
 * payment attempt on it.
 */
class CartCheckoutReuseTest extends AdvisorPortalTestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        Http::fake([
            'api.paystack.co/transaction/initialize' => Http::response([
                'status' => true,
                'data' => ['authorization_url' => 'https://paystack.test/pay', 'access_code' => 'ac_test', 'reference' => 'ref'],
            ]),
            // An abandoned card checkout, as Paystack reports it.
            'api.paystack.co/transaction/verify/*' => Http::response([
                'status' => true,
                'data' => ['status' => 'abandoned'],
            ]),
        ]);
    }

    public function test_checking_out_the_same_cart_twice_reuses_one_order(): void
    {
        $client = $this->makeClient();
        $service = $this->activeService();

        foreach ([1, 2] as $_) {
            $this->actingAs($client->user)
                ->withSession(['cart' => ['services' => [$service->id]]])
                // Inertia::location() only answers 409 to an Inertia visit
                // (the cart page posts through router.post); a plain request
                // gets an ordinary redirect.
                ->withHeaders(['X-Inertia' => 'true'])
                ->post(route('portal.cart.checkout'))
                ->assertStatus(409); // hand-off to Paystack
        }

        $this->assertSame(1, Engagement::where('client_id', $client->id)->count());
        $this->assertSame(1, ServiceOrder::where('client_id', $client->id)->count());
        // The first attempt was retired as failed and a fresh one started.
        $this->assertSame(2, Payment::where('client_id', $client->id)->count());
    }

    public function test_a_changed_cart_gets_its_own_order(): void
    {
        $client = $this->makeClient();
        $first = $this->activeService();
        $second = $this->activeService();

        $this->actingAs($client->user)->withSession(['cart' => ['services' => [$first->id]]])->post(route('portal.cart.checkout'));
        $this->actingAs($client->user)->withSession(['cart' => ['services' => [$first->id, $second->id]]])->post(route('portal.cart.checkout'));

        $this->assertSame(2, Engagement::where('client_id', $client->id)->count());
    }

    public function test_a_stale_unpaid_order_nobody_tried_to_pay_is_cancelled(): void
    {
        $client = $this->makeClient();
        $stale = $this->staleCartEngagement($client);
        $order = $this->unpaidOrder(['engagement' => $stale]);

        $this->actingAs($client->user)
            ->withSession(['cart' => ['services' => [$this->activeService()->id]]])
            ->post(route('portal.cart.checkout'));

        $this->assertSame('cancelled', $order->fresh()->status);
    }

    public function test_a_recent_unpaid_order_is_left_alone(): void
    {
        $client = $this->makeClient();
        $recent = $this->staleCartEngagement($client, minutesOld: 2);
        $order = $this->unpaidOrder(['engagement' => $recent]);

        $this->actingAs($client->user)
            ->withSession(['cart' => ['services' => [$this->activeService()->id]]])
            ->post(route('portal.cart.checkout'));

        $this->assertSame('pending_payment', $order->fresh()->status);
    }

    public function test_an_order_with_a_payment_attempt_is_never_cancelled(): void
    {
        $client = $this->makeClient();
        $stale = $this->staleCartEngagement($client);
        $order = $this->unpaidOrder(['engagement' => $stale]);

        Model::unguarded(fn () => Payment::create([
            'client_id' => $client->id,
            'payable_type' => Engagement::class,
            'payable_id' => $stale->id,
            'amount' => 5000,
            'type' => 'full',
            'provider' => 'paystack',
            'status' => 'failed',
            'transaction_ref' => 'PSK_OLD',
        ]));

        $this->actingAs($client->user)
            ->withSession(['cart' => ['services' => [$this->activeService()->id]]])
            ->post(route('portal.cart.checkout'));

        $this->assertSame('pending_payment', $order->fresh()->status);
    }

    private function activeService(): Service
    {
        $service = $this->makeService();
        $service->forceFill(['is_active' => true])->save();

        return $service;
    }

    private function staleCartEngagement($client, int $minutesOld = 30): Engagement
    {
        return Model::unguarded(fn () => Engagement::create([
            'client_id' => $client->id,
            'source' => 'cart',
            'created_at' => now()->subMinutes($minutesOld),
        ]));
    }
}
