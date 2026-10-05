<?php

namespace Tests\Feature\AdvisorPortal;

/**
 * The advisor availability ping behind the website chat's online/offline
 * indicator. (The "runs on every admin page" part is front-end — it lives in
 * AdminLayout — so what's covered here is the endpoint it calls.)
 */
class HeartbeatTest extends AdvisorPortalTestCase
{
    public function test_a_ping_marks_the_advisor_as_just_seen(): void
    {
        $advisor = $this->makeAdvisor();
        $this->assertNull($this->fresh($advisor, 'last_seen_at'));

        $this->actingAs($advisor->user)
            ->postJson('/admin/advisor/heartbeat')
            ->assertOk()
            ->assertJson(['ok' => true]);

        $seen = $advisor->fresh()->last_seen_at;
        $this->assertNotNull($seen);
        $this->assertTrue($seen->gt(now()->subMinute()));
    }

    public function test_a_ping_only_updates_the_callers_own_advisor(): void
    {
        $me = $this->makeAdvisor();
        $other = $this->makeAdvisor();

        $this->actingAs($me->user)->postJson('/admin/advisor/heartbeat')->assertOk();

        $this->assertNotNull($this->fresh($me, 'last_seen_at'));
        $this->assertNull($this->fresh($other, 'last_seen_at'));
    }

    public function test_an_agent_without_an_advisor_profile_is_refused(): void
    {
        $this->actingAs($this->makeUser('agent'))->postJson('/admin/advisor/heartbeat')->assertForbidden();
    }

    public function test_clients_and_staff_cannot_ping(): void
    {
        foreach (['client', 'staff'] as $role) {
            $this->actingAs($this->makeUser($role))->postJson('/admin/advisor/heartbeat')->assertForbidden();
        }
    }
}
