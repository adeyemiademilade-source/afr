<?php

namespace Tests\Feature\ClientPortal;

use Tests\Feature\AdvisorPortal\AdvisorPortalTestCase;

/**
 * Throttling on the portal's write endpoints (App\Providers\
 * AppServiceProvider::configureRateLimiting(), applied in routes/client.php)
 * and the length caps on free-text fields.
 */
class RateLimitAndLimitsTest extends AdvisorPortalTestCase
{
    public function test_chat_messages_are_throttled_per_client(): void
    {
        $client = $this->makeClient();

        for ($i = 0; $i < 20; $i++) {
            $this->actingAs($client->user)
                ->postJson(route('portal.advisor.messages.store'), ['body' => 'hello']);
        }

        $this->actingAs($client->user)
            ->postJson(route('portal.advisor.messages.store'), ['body' => 'hello'])
            ->assertStatus(429);

        // Another client is unaffected by the first one's burst.
        $status = $this->actingAs($this->makeClient()->user)
            ->postJson(route('portal.advisor.messages.store'), ['body' => 'hello'])
            ->getStatusCode();

        $this->assertNotSame(429, $status);
    }

    public function test_checkout_is_throttled(): void
    {
        $client = $this->makeClient();

        for ($i = 0; $i < 10; $i++) {
            $this->actingAs($client->user)->post(route('portal.cart.checkout'));
        }

        $this->actingAs($client->user)
            ->post(route('portal.cart.checkout'))
            ->assertStatus(429);
    }

    public function test_order_notes_have_a_length_cap(): void
    {
        $client = $this->makeClient();
        $service = $this->makeService();

        $this->actingAs($client->user)
            ->post(route('portal.services.store'), [
                'service_id' => $service->id,
                'notes' => str_repeat('a', 5001),
            ])
            ->assertSessionHasErrors('notes');
    }
}
