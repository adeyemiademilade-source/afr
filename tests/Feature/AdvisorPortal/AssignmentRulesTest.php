<?php

namespace Tests\Feature\AdvisorPortal;

use App\Models\Engagement;
use App\Models\ServiceOrder;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

/**
 * Every admin path that hands work to an advisor applies the same rule:
 * the advisor must be verified and under max_cases. Capacity counts open
 * cases AND open standalone orders; a filing inside someone else's case is
 * a slice of that case and doesn't count.
 */
class AssignmentRulesTest extends AdvisorPortalTestCase
{
    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();

        $this->admin = $this->makeUser('admin');
    }

    /** An advisor whose caseload is already full (max_cases 1, one open standalone order). */
    private function fullAdvisor(): \App\Models\Advisor
    {
        $advisor = $this->makeAdvisor(['max_cases' => 1]);
        $this->makeOrder(['advisor_id' => $advisor->id]);

        return $advisor;
    }

    private function unverifiedAdvisor(): \App\Models\Advisor
    {
        return $this->makeAdvisor(['verification_status' => 'pending']);
    }

    // ---- how the caseload is counted ---------------------------------

    public function test_the_caseload_counts_open_cases_and_open_standalone_orders_only(): void
    {
        $advisor = $this->makeAdvisor();
        $other = $this->makeAdvisor();

        // Counted: an open case they own, and an open standalone order.
        $this->makeOrder(['engagement' => $this->makeEngagement(null, $advisor), 'advisor_id' => $advisor->id]);
        $this->makeOrder(['advisor_id' => $advisor->id]);
        $this->makeOrder(['advisor_id' => $advisor->id, 'status' => 'pending_payment', 'paid' => false]);

        // Not counted: finished standalone orders, a closed case, and a
        // filing inside a case somebody else owns.
        $this->makeOrder(['advisor_id' => $advisor->id, 'status' => 'completed']);
        $this->makeOrder(['advisor_id' => $advisor->id, 'status' => 'cancelled']);
        $this->makeOrder(['engagement' => $this->makeEngagement(null, $advisor), 'advisor_id' => $advisor->id, 'status' => 'completed']);
        $this->makeOrder(['engagement' => $this->makeEngagement(null, $other), 'advisor_id' => $advisor->id]);

        $this->assertSame(1 + 2, $advisor->openCaseCount());
    }

    public function test_the_blocker_reports_unverified_before_capacity_and_is_null_when_fine(): void
    {
        $this->assertNull($this->makeAdvisor()->assignmentBlocker());

        $this->assertNotNull($this->unverifiedAdvisor()->assignmentBlocker());
        $this->assertNotNull($this->fullAdvisor()->assignmentBlocker());

        // A filing inside a case doesn't add to the load, so a full advisor passes.
        $this->assertNull($this->fullAdvisor()->assignmentBlocker(addsToCaseload: false));
        // ...but an unverified one never does.
        $this->assertNotNull($this->unverifiedAdvisor()->assignmentBlocker(addsToCaseload: false));
    }

    public function test_the_advisors_page_reports_the_same_caseload_number(): void
    {
        $advisor = $this->makeAdvisor();
        $this->makeOrder(['engagement' => $this->makeEngagement(null, $advisor), 'advisor_id' => $advisor->id]);
        $this->makeOrder(['advisor_id' => $advisor->id]);

        $this->actingAs($this->admin)
            ->get('/admin/advisors')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('admin/advisors/Index')
                ->where('advisors.0.open_cases_count', 2)
            );
    }

    // ---- assigning an existing case ----------------------------------

    public function test_assigning_a_case_to_an_unverified_advisor_is_refused(): void
    {
        $case = $this->makeEngagement();

        $this->actingAs($this->admin)
            ->patch("/admin/engagements/{$case->id}/assign-advisor", ['advisor_id' => $this->unverifiedAdvisor()->id])
            ->assertSessionHasErrors('advisor_id');

        $this->assertNull($this->fresh($case, 'advisor_id'));
    }

    public function test_assigning_a_case_to_a_full_advisor_is_refused_even_when_the_load_is_standalone_orders(): void
    {
        $case = $this->makeEngagement();

        $this->actingAs($this->admin)
            ->patch("/admin/engagements/{$case->id}/assign-advisor", ['advisor_id' => $this->fullAdvisor()->id])
            ->assertSessionHasErrors('advisor_id');

        $this->assertNull($this->fresh($case, 'advisor_id'));
    }

    public function test_finishing_a_standalone_order_frees_up_capacity(): void
    {
        $advisor = $this->makeAdvisor(['max_cases' => 1]);
        $order = $this->makeOrder(['advisor_id' => $advisor->id]);
        $case = $this->makeEngagement();

        $this->actingAs($this->admin)
            ->patch("/admin/engagements/{$case->id}/assign-advisor", ['advisor_id' => $advisor->id])
            ->assertSessionHasErrors('advisor_id');

        $order->update(['status' => 'completed']);

        $this->patch("/admin/engagements/{$case->id}/assign-advisor", ['advisor_id' => $advisor->id])
            ->assertSessionHasNoErrors();
        $this->assertSame($advisor->id, (int) $this->fresh($case, 'advisor_id'));
    }

    public function test_a_partial_filing_in_someone_elses_case_does_not_use_up_capacity(): void
    {
        $advisor = $this->makeAdvisor(['max_cases' => 1]);
        $this->makeOrder(['engagement' => $this->makeEngagement(null, $this->makeAdvisor()), 'advisor_id' => $advisor->id]);
        $case = $this->makeEngagement();

        $this->actingAs($this->admin)
            ->patch("/admin/engagements/{$case->id}/assign-advisor", ['advisor_id' => $advisor->id])
            ->assertSessionHasNoErrors();
    }

    public function test_assigning_syncs_unassigned_filings_and_leaves_others_alone(): void
    {
        $advisor = $this->makeAdvisor();
        $partial = $this->makeAdvisor();
        $case = $this->makeEngagement();
        $unassigned = $this->makeOrder(['engagement' => $case]);
        $given = $this->makeOrder(['engagement' => $case, 'advisor_id' => $partial->id]);

        $this->actingAs($this->admin)
            ->patch("/admin/engagements/{$case->id}/assign-advisor", ['advisor_id' => $advisor->id])
            ->assertSessionHasNoErrors();

        $this->assertSame($advisor->id, (int) $this->fresh($unassigned, 'advisor_id'));
        $this->assertSame($partial->id, (int) $this->fresh($given, 'advisor_id'));
    }

    public function test_re_saving_the_advisor_who_already_owns_the_case_is_not_blocked_at_capacity(): void
    {
        $advisor = $this->makeAdvisor(['max_cases' => 1]);
        $case = $this->makeEngagement(null, $advisor);
        $this->makeOrder(['engagement' => $case, 'advisor_id' => $advisor->id]);

        $this->actingAs($this->admin)
            ->patch("/admin/engagements/{$case->id}/assign-advisor", ['advisor_id' => $advisor->id])
            ->assertSessionHasNoErrors();
    }

    // ---- creating a case with an advisor -----------------------------

    public function test_creating_a_case_for_an_unverified_or_full_advisor_is_refused(): void
    {
        $client = $this->makeClient();
        $package = $this->makePackage();

        foreach ([$this->unverifiedAdvisor(), $this->fullAdvisor()] as $advisor) {
            $this->actingAs($this->admin)
                ->post('/admin/engagements', ['client_id' => $client->id, 'package_id' => $package->id, 'advisor_id' => $advisor->id])
                ->assertSessionHasErrors('advisor_id');
        }

        $this->assertSame(0, Engagement::count());
    }

    public function test_creating_a_case_for_a_verified_advisor_with_room_works(): void
    {
        $advisor = $this->makeAdvisor();
        $client = $this->makeClient();
        $package = $this->makePackage();
        $package->services()->attach($this->makeService()->id, ['quantity' => 1, 'sort_order' => 0]);

        $this->actingAs($this->admin)
            ->post('/admin/engagements', ['client_id' => $client->id, 'package_id' => $package->id, 'advisor_id' => $advisor->id])
            ->assertSessionHasNoErrors();

        $case = Engagement::firstOrFail();
        $this->assertSame($advisor->id, (int) $case->advisor_id);
        $this->assertSame(1, $case->serviceOrders()->where('advisor_id', $advisor->id)->count());
    }

    // ---- creating an individual order --------------------------------

    public function test_creating_a_standalone_order_for_an_unverified_or_full_advisor_is_refused(): void
    {
        $client = $this->makeClient();
        $service = $this->makeService();

        foreach ([$this->unverifiedAdvisor(), $this->fullAdvisor()] as $advisor) {
            $before = ServiceOrder::count();

            $this->actingAs($this->admin)
                ->post('/admin/service-orders', ['client_id' => $client->id, 'service_id' => $service->id, 'advisor_id' => $advisor->id])
                ->assertSessionHasErrors('advisor_id');

            $this->assertSame($before, ServiceOrder::count());
        }
    }

    public function test_creating_an_order_inside_a_case_only_needs_a_verified_advisor(): void
    {
        $case = $this->makeEngagement();
        $service = $this->makeService();
        $payload = ['client_id' => $case->client_id, 'engagement_id' => $case->id, 'service_id' => $service->id];

        // A full advisor is fine: the filing doesn't add a case to their load.
        $this->actingAs($this->admin)
            ->post('/admin/service-orders', $payload + ['advisor_id' => $this->fullAdvisor()->id])
            ->assertSessionHasNoErrors();

        // An unverified one never is.
        $this->post('/admin/service-orders', $payload + ['advisor_id' => $this->unverifiedAdvisor()->id])
            ->assertSessionHasErrors('advisor_id');
    }

    public function test_creating_an_order_with_no_advisor_is_unaffected(): void
    {
        $client = $this->makeClient();

        $this->actingAs($this->admin)
            ->post('/admin/service-orders', ['client_id' => $client->id, 'service_id' => $this->makeService()->id])
            ->assertSessionHasNoErrors();

        $this->assertSame(1, ServiceOrder::count());
    }

    // ---- re-assigning an individual order ----------------------------

    public function test_assigning_an_existing_order_to_an_unverified_or_full_advisor_is_refused(): void
    {
        $order = $this->makeOrder();

        foreach ([$this->unverifiedAdvisor(), $this->fullAdvisor()] as $advisor) {
            $this->actingAs($this->admin)
                ->patch("/admin/service-orders/{$order->id}", ['advisor_id' => $advisor->id])
                ->assertSessionHasErrors('advisor_id');
        }

        $this->assertNull($this->fresh($order, 'advisor_id'));
    }

    public function test_a_full_advisor_can_still_be_given_a_filing_inside_a_case_or_a_finished_order(): void
    {
        $full = $this->fullAdvisor();
        $inCase = $this->makeOrder(['engagement' => $this->makeEngagement()]);
        $finished = $this->makeOrder(['status' => 'completed']);

        $this->actingAs($this->admin)
            ->patch("/admin/service-orders/{$inCase->id}", ['advisor_id' => $full->id])
            ->assertSessionHasNoErrors();
        $this->patch("/admin/service-orders/{$finished->id}", ['advisor_id' => $full->id])
            ->assertSessionHasNoErrors();

        $this->assertSame($full->id, (int) $this->fresh($inCase, 'advisor_id'));
        $this->assertSame($full->id, (int) $this->fresh($finished, 'advisor_id'));
    }

    public function test_saving_other_fields_never_re_checks_the_current_advisor(): void
    {
        $full = $this->fullAdvisor();
        $order = ServiceOrder::where('advisor_id', $full->id)->firstOrFail();

        // Same advisor re-sent, and advisor cleared: neither is a new hand-over.
        $this->actingAs($this->admin)
            ->patch("/admin/service-orders/{$order->id}", ['advisor_id' => $full->id, 'notes' => 'still theirs'])
            ->assertSessionHasNoErrors();
        $this->assertSame('still theirs', $this->fresh($order, 'notes'));

        $this->patch("/admin/service-orders/{$order->id}", ['advisor_id' => null])->assertSessionHasNoErrors();
        $this->assertNull($this->fresh($order, 'advisor_id'));
    }
}
