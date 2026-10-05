<?php

namespace Tests\Feature\AdvisorPortal;

use Inertia\Testing\AssertableInertia as Assert;

/**
 * Who can see and touch what in My Cases. These are the rules most worth
 * protecting: a "partial" advisor (holds some filings of a case someone else
 * owns) sees only their own filings, and nobody reaches a case they have no
 * part in.
 */
class CaseScopingTest extends AdvisorPortalTestCase
{
    public function test_a_client_cannot_open_my_cases(): void
    {
        $this->actingAs($this->makeUser('client'))
            ->get('/admin/my-cases')
            ->assertForbidden();
    }

    public function test_staff_cannot_open_my_cases(): void
    {
        $this->actingAs($this->makeUser('staff'))
            ->get('/admin/my-cases')
            ->assertForbidden();
    }

    public function test_an_agent_without_an_advisor_profile_is_refused(): void
    {
        $this->actingAs($this->makeUser('agent'))
            ->get('/admin/my-cases')
            ->assertForbidden();
    }

    public function test_the_list_has_owned_cases_partial_cases_and_standalone_orders_but_nobody_elses(): void
    {
        $me = $this->makeAdvisor();
        $other = $this->makeAdvisor();

        $owned = $this->makeEngagement(null, $me);
        $this->makeOrder(['engagement' => $owned, 'advisor_id' => $me->id]);

        $partial = $this->makeEngagement(null, $other);
        $this->makeOrder(['engagement' => $partial, 'advisor_id' => $me->id]);

        $standalone = $this->makeOrder(['advisor_id' => $me->id]);

        $theirs = $this->makeEngagement(null, $other);
        $this->makeOrder(['engagement' => $theirs, 'advisor_id' => $other->id]);
        $this->makeOrder(['advisor_id' => $other->id]);

        $this->actingAs($me->user)
            ->get('/admin/my-cases')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('admin/dashboards/advisor-cases')
                ->has('cases', 3)
                ->where('cases', fn ($cases) => collect($cases)->pluck('reference')->sort()->values()->all()
                    === collect([$owned->reference, $partial->reference, $standalone->reference])->sort()->values()->all())
            );
    }

    public function test_the_owner_sees_every_filing_on_their_case(): void
    {
        $owner = $this->makeAdvisor();
        $other = $this->makeAdvisor();
        $case = $this->makeEngagement(null, $owner);
        $this->makeOrder(['engagement' => $case, 'advisor_id' => $owner->id]);
        $this->makeOrder(['engagement' => $case, 'advisor_id' => $other->id]);
        $this->makeOrder(['engagement' => $case]);

        $this->actingAs($owner->user)
            ->get("/admin/my-cases/{$case->id}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('case.partial', false)
                ->has('case.service_orders', 3)
            );
    }

    public function test_a_partial_advisor_sees_only_their_own_filings_of_the_case(): void
    {
        $owner = $this->makeAdvisor();
        $partial = $this->makeAdvisor();
        $case = $this->makeEngagement(null, $owner);
        $mine = $this->makeOrder(['engagement' => $case, 'advisor_id' => $partial->id]);
        $this->makeOrder(['engagement' => $case, 'advisor_id' => $owner->id]);
        $this->makeOrder(['engagement' => $case]);

        $this->actingAs($partial->user)
            ->get("/admin/my-cases/{$case->id}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('case.partial', true)
                ->has('case.service_orders', 1)
                ->where('case.service_orders.0.id', $mine->id)
                // Owner-only parts of the case stay hidden.
                ->where('case.urls.notes', null)
                ->where('case.sla_status', null)
            );
    }

    public function test_an_uninvolved_advisor_cannot_open_a_case_or_a_standalone_order(): void
    {
        $owner = $this->makeAdvisor();
        $stranger = $this->makeAdvisor();
        $case = $this->makeEngagement(null, $owner);
        $this->makeOrder(['engagement' => $case, 'advisor_id' => $owner->id]);
        $standalone = $this->makeOrder(['advisor_id' => $owner->id]);

        $this->actingAs($stranger->user);

        $this->get("/admin/my-cases/{$case->id}")->assertForbidden();
        $this->get("/admin/my-cases/orders/{$standalone->id}")->assertForbidden();
    }

    public function test_an_uninvolved_advisor_cannot_update_resolve_or_annotate(): void
    {
        $owner = $this->makeAdvisor();
        $stranger = $this->makeAdvisor();
        $case = $this->makeEngagement(null, $owner);
        $filing = $this->makeOrder(['engagement' => $case, 'advisor_id' => $owner->id]);
        $standalone = $this->makeOrder(['advisor_id' => $owner->id]);

        $this->actingAs($stranger->user);

        $this->patch("/admin/my-cases/{$case->id}/service-orders/{$filing->id}", ['notes' => 'x'])->assertForbidden();
        $this->patch("/admin/my-cases/{$case->id}/resolve")->assertForbidden();
        $this->post("/admin/my-cases/{$case->id}/notes", ['content' => 'x'])->assertForbidden();
        $this->patch("/admin/my-cases/orders/{$standalone->id}", ['notes' => 'x'])->assertForbidden();
        $this->patch("/admin/my-cases/orders/{$standalone->id}/resolve")->assertForbidden();

        $this->assertSame('in_progress', $this->fresh($filing, 'status'));
        $this->assertSame('in_progress', $this->fresh($standalone, 'status'));
    }

    public function test_a_partial_advisor_cannot_work_someone_elses_filing_in_the_same_case(): void
    {
        $owner = $this->makeAdvisor();
        $partial = $this->makeAdvisor();
        $case = $this->makeEngagement(null, $owner);
        $mine = $this->makeOrder(['engagement' => $case, 'advisor_id' => $partial->id]);
        $notMine = $this->makeOrder(['engagement' => $case, 'advisor_id' => $owner->id]);

        $this->actingAs($partial->user);

        $this->patch("/admin/my-cases/{$case->id}/service-orders/{$notMine->id}", ['notes' => 'hijack'])->assertForbidden();
        $this->assertNull($this->fresh($notMine, 'notes'));

        $this->patch("/admin/my-cases/{$case->id}/service-orders/{$mine->id}", ['notes' => 'ok'])->assertRedirect();
        $this->assertSame('ok', $this->fresh($mine, 'notes'));
    }

    public function test_only_the_case_owner_can_add_case_notes(): void
    {
        $owner = $this->makeAdvisor();
        $partial = $this->makeAdvisor();
        $case = $this->makeEngagement(null, $owner);
        $this->makeOrder(['engagement' => $case, 'advisor_id' => $partial->id]);

        $this->actingAs($partial->user)
            ->post("/admin/my-cases/{$case->id}/notes", ['content' => 'nope'])
            ->assertForbidden();

        $this->actingAs($owner->user)
            ->post("/admin/my-cases/{$case->id}/notes", ['content' => 'fine'])
            ->assertRedirect();
    }

    public function test_a_filing_cannot_be_updated_through_a_different_case_url(): void
    {
        $advisor = $this->makeAdvisor();
        $caseA = $this->makeEngagement(null, $advisor);
        $caseB = $this->makeEngagement(null, $advisor);
        $filingOfB = $this->makeOrder(['engagement' => $caseB, 'advisor_id' => $advisor->id]);

        $this->actingAs($advisor->user)
            ->patch("/admin/my-cases/{$caseA->id}/service-orders/{$filingOfB->id}", ['notes' => 'x'])
            ->assertNotFound();
    }

    public function test_document_review_follows_who_holds_the_work(): void
    {
        $owner = $this->makeAdvisor();
        $partial = $this->makeAdvisor();
        $stranger = $this->makeAdvisor();

        $case = $this->makeEngagement(null, $owner);
        $ownFiling = $this->makeOrder(['engagement' => $case, 'advisor_id' => $partial->id]);
        $ownersFiling = $this->makeOrder(['engagement' => $case, 'advisor_id' => $owner->id]);

        $onOwnFiling = $this->makeDocument($ownFiling);
        $onOwnersFiling = $this->makeDocument($ownersFiling);
        $onCase = $this->makeDocument($case);

        // The partial advisor reviews documents on their own filing only.
        $this->actingAs($partial->user);
        $this->patch("/admin/my-cases/documents/{$onOwnFiling->id}/approve")->assertRedirect();
        $this->patch("/admin/my-cases/documents/{$onOwnersFiling->id}/approve")->assertForbidden();
        $this->patch("/admin/my-cases/documents/{$onCase->id}/approve")->assertForbidden();

        // The owner reviews everything on the case.
        $this->actingAs($owner->user);
        $this->patch("/admin/my-cases/documents/{$onOwnersFiling->id}/approve")->assertRedirect();
        $this->patch("/admin/my-cases/documents/{$onCase->id}/approve")->assertRedirect();

        // An advisor with no part in the case reviews nothing.
        $untouched = $this->makeDocument($ownFiling);
        $this->actingAs($stranger->user);
        $this->patch("/admin/my-cases/documents/{$untouched->id}/approve")->assertForbidden();
        $this->patch("/admin/my-cases/documents/{$untouched->id}/reject", ['rejection_reason' => 'x'])->assertForbidden();
        $this->get("/admin/my-cases/documents/{$untouched->id}/preview")->assertForbidden();

        $this->assertSame('approved', $this->fresh($onOwnFiling, 'status'));
        $this->assertSame('pending', $this->fresh($untouched, 'status'));
    }

    public function test_a_document_attached_to_nothing_is_refused(): void
    {
        $advisor = $this->makeAdvisor();
        $client = $this->makeClient();

        $orphan = \Illuminate\Database\Eloquent\Model::unguarded(fn () => \App\Models\Document::create([
            'client_id' => $client->id,
            'type' => 'national_id',
            'file_path' => 'documents/test/orphan.pdf',
            'status' => 'pending',
        ]));

        $this->actingAs($advisor->user)
            ->patch("/admin/my-cases/documents/{$orphan->id}/approve")
            ->assertForbidden();
    }
}
