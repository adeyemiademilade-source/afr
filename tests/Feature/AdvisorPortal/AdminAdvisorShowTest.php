<?php

namespace Tests\Feature\AdvisorPortal;

use Inertia\Testing\AssertableInertia as Assert;

/**
 * Admin > Advisors > show: the full picture of one advisor, reachable from
 * the name on the index page.
 */
class AdminAdvisorShowTest extends AdvisorPortalTestCase
{
    public function test_admin_sees_the_advisors_cases_clients_and_calls(): void
    {
        $advisor = $this->makeAdvisor(['max_cases' => 5]);
        $client = $this->makeClient();
        $engagement = $this->makeEngagement($client, $advisor);
        $standalone = $this->makeOrder(['advisor_id' => $advisor->id]);
        $this->makeCall($advisor);

        $this->actingAs($this->makeUser('admin'))
            ->get(route('admin.advisors.show', $advisor))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('admin/advisors/Show')
                ->where('advisor.id', $advisor->id)
                ->has('cases', 2)
                // Links open the admin pages, not the advisor-only /admin/my-cases ones.
                ->where('cases', function ($cases) use ($engagement, $standalone) {
                    $urls = collect($cases)->pluck('url');

                    return $urls->contains(route('admin.engagements.show', $engagement->id))
                        && $urls->contains(route('admin.service-orders.show', $standalone->id));
                })
                ->where('stats.total_cases', 2)
                ->where('stats.max_cases', 5)
                ->where('stats.calls_upcoming', 1)
                ->has('calls', 1)
                ->has('clients', 2)
            );
    }

    public function test_primary_clients_are_flagged(): void
    {
        $advisor = $this->makeAdvisor();
        $this->makeClient(['advisor_id' => $advisor->id]);

        $this->actingAs($this->makeUser('admin'))
            ->get(route('admin.advisors.show', $advisor))
            ->assertInertia(fn (Assert $page) => $page
                ->has('clients', 1)
                ->where('clients.0.is_primary', true)
            );
    }

    public function test_a_removed_advisor_is_not_found(): void
    {
        $advisor = $this->makeAdvisor();
        $advisor->delete();

        $this->actingAs($this->makeUser('admin'))
            ->get(route('admin.advisors.show', $advisor->id))
            ->assertNotFound();
    }

    public function test_an_advisor_cannot_open_the_admin_advisor_page(): void
    {
        $advisor = $this->makeAdvisor();

        $this->actingAs($advisor->user)
            ->get(route('admin.advisors.show', $advisor))
            ->assertForbidden();
    }
}
