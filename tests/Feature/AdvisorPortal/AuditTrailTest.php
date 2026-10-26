<?php

namespace Tests\Feature\AdvisorPortal;

use App\Models\CaseActivity;
use Illuminate\Database\Eloquent\Model;
use Inertia\Testing\AssertableInertia as Assert;

/**
 * The audit trail: every change to a case or filing leaves a row saying who
 * did it, what changed and when — whichever screen (or the payment webhook)
 * made the change — and an advisor only ever reads the part of it they're
 * allowed to see.
 */
class AuditTrailTest extends AdvisorPortalTestCase
{
    /** Rows for one filing/case, oldest first, optionally of a single event. */
    private function rows(Model $subject, ?string $event = null)
    {
        $column = $subject instanceof \App\Models\ServiceOrder ? 'service_order_id' : 'engagement_id';

        return CaseActivity::query()
            ->where($column, $subject->id)
            ->when($event, fn ($q) => $q->where('event', $event))
            ->orderBy('id')
            ->get();
    }

    // ---- filings -------------------------------------------------------

    public function test_creating_an_order_records_it_and_its_initial_assignment(): void
    {
        $advisor = $this->makeAdvisor();
        $order = $this->makeOrder(['advisor_id' => $advisor->id]);

        $this->assertCount(1, $this->rows($order, 'created'));

        $assigned = $this->rows($order, 'advisor_assigned');
        $this->assertCount(1, $assigned);
        $this->assertNull($assigned[0]->properties['from']);
        $this->assertSame($advisor->user->name, $assigned[0]->properties['to']);
    }

    public function test_an_advisors_status_change_records_who_what_and_when(): void
    {
        $advisor = $this->makeAdvisor();
        $order = $this->makeOrder(['advisor_id' => $advisor->id]);

        $this->actingAs($advisor->user)
            ->patch("/admin/my-cases/orders/{$order->id}", ['status' => 'completed'])
            ->assertSessionHasNoErrors();

        $row = $this->rows($order, 'status_changed')->last();

        $this->assertSame($advisor->user_id, (int) $row->actor_user_id);
        $this->assertSame($advisor->user->name, $row->actor_name);
        $this->assertSame('advisor', $row->actor_role);
        $this->assertSame(['from' => 'in_progress', 'to' => 'completed'], $row->properties);
        $this->assertSame('Status changed: In progress → Completed', $row->summary);
        $this->assertNotNull($row->created_at);
    }

    public function test_notes_edits_keep_the_text_before_and_after(): void
    {
        $advisor = $this->makeAdvisor();
        $order = $this->makeOrder(['advisor_id' => $advisor->id]);
        $this->actingAs($advisor->user);

        $this->patch("/admin/my-cases/orders/{$order->id}", ['notes' => 'Called the client']);
        $this->patch("/admin/my-cases/orders/{$order->id}", ['notes' => 'Called the client twice']);

        $rows = $this->rows($order, 'notes_changed');

        $this->assertCount(2, $rows);
        $this->assertSame(['from' => null, 'to' => 'Called the client'], $rows[0]->properties);
        $this->assertSame(['from' => 'Called the client', 'to' => 'Called the client twice'], $rows[1]->properties);
        $this->assertSame('Notes added', $rows[0]->summary);
        $this->assertSame('Notes edited', $rows[1]->summary);
    }

    public function test_sub_status_and_documents_required_changes_are_recorded(): void
    {
        $advisor = $this->makeAdvisor();
        $order = $this->makeOrder(['advisor_id' => $advisor->id]);

        $this->actingAs($advisor->user)
            ->patch("/admin/my-cases/orders/{$order->id}", ['sub_status' => 'cac_submitted', 'documents_required' => 4]);

        $this->assertSame(
            ['from' => null, 'to' => 'cac_submitted'],
            $this->rows($order, 'sub_status_changed')->last()->properties
        );
        $this->assertSame(
            ['from' => 0, 'to' => 4],
            $this->rows($order, 'documents_required_changed')->last()->properties
        );
    }

    public function test_saving_without_changing_anything_adds_no_rows(): void
    {
        $advisor = $this->makeAdvisor();
        $order = $this->makeOrder(['advisor_id' => $advisor->id, 'notes' => 'Same note']);
        $before = CaseActivity::count();

        $this->actingAs($advisor->user)
            ->patch("/admin/my-cases/orders/{$order->id}", ['notes' => 'Same note', 'status' => 'in_progress']);

        $this->assertSame($before, CaseActivity::count());
    }

    public function test_changes_with_nobody_signed_in_are_attributed_to_the_system(): void
    {
        $order = $this->unpaidOrder();

        // What Payment::markSuccessful() does when the webhook lands.
        $order->update(['paid' => true, 'status' => 'in_progress']);

        $payment = $this->rows($order, 'payment_received')->last();
        $status = $this->rows($order, 'status_changed')->last();

        foreach ([$payment, $status] as $row) {
            $this->assertNull($row->actor_user_id);
            $this->assertSame('System', $row->actorLabel());
        }
        $this->assertSame('Payment received', $payment->summary);
        $this->assertSame(['from' => 'pending_payment', 'to' => 'in_progress'], $status->properties);
    }

    public function test_a_refund_is_recorded_against_the_filing_and_names_who_did_it(): void
    {
        $advisor = $this->makeAdvisor();
        $case = $this->makeEngagement(null, $advisor);
        $filing = $this->makeOrder(['engagement' => $case, 'advisor_id' => $advisor->id]);
        $admin = $this->makeUser('admin');

        // What Payment::refund() does to each order it covers.
        $this->actingAs($admin);
        $filing->update(['paid' => false, 'refunded_at' => now()]);

        $row = $this->rows($filing, 'payment_refunded')->last();

        $this->assertNotNull($row);
        $this->assertSame($admin->id, (int) $row->actor_user_id);
        $this->assertSame('admin', $row->actor_role);
        $this->assertSame($case->id, (int) $row->engagement_id);
        $this->assertSame('Payment refunded — marked unpaid again', $row->summary);
        // The refund reason lives on the payment, not on a row advisors can read.
        $this->assertNull($row->properties);
    }

    public function test_going_unpaid_without_a_refund_stamp_is_not_reported_as_a_refund(): void
    {
        $order = $this->makeOrder();

        $order->update(['paid' => false]);
        $this->assertCount(0, $this->rows($order, 'payment_refunded'));

        // Later edits to an already-refunded order don't repeat the row either.
        $order->update(['refunded_at' => now()]);
        $order->update(['notes' => 'Waiting on the client']);

        $this->assertCount(1, $this->rows($order, 'payment_refunded'));
    }

    public function test_a_partial_advisor_sees_the_refund_on_their_own_filing_only(): void
    {
        $owner = $this->makeAdvisor();
        $partial = $this->makeAdvisor();
        $case = $this->makeEngagement(null, $owner);
        $mine = $this->makeOrder(['engagement' => $case, 'advisor_id' => $partial->id]);
        $notMine = $this->makeOrder(['engagement' => $case, 'advisor_id' => $owner->id]);

        $mine->update(['paid' => false, 'refunded_at' => now()]);
        $notMine->update(['paid' => false, 'refunded_at' => now()]);

        $this->actingAs($partial->user)
            ->get("/admin/my-cases/{$case->id}")
            ->assertInertia(fn (Assert $page) => $page
                ->where('case.activity', fn ($activity) => collect($activity)
                    ->where('event', 'payment_refunded')
                    ->every(fn ($a) => str_starts_with((string) $a['filing'], $mine->reference))
                    && collect($activity)->where('event', 'payment_refunded')->count() === 1));
    }

    public function test_an_admin_reassigning_an_order_records_the_old_and_new_advisor(): void
    {
        $first = $this->makeAdvisor();
        $second = $this->makeAdvisor();
        $order = $this->makeOrder(['advisor_id' => $first->id]);
        $admin = $this->makeUser('admin');

        $this->actingAs($admin)
            ->patch("/admin/service-orders/{$order->id}", ['advisor_id' => $second->id])
            ->assertSessionHasNoErrors();

        $row = $this->rows($order, 'advisor_assigned')->last();

        $this->assertSame($admin->id, (int) $row->actor_user_id);
        $this->assertSame('admin', $row->actor_role);
        $this->assertSame(['from' => $first->user->name, 'to' => $second->user->name], $row->properties);
        $this->assertSame("Advisor changed: {$first->user->name} → {$second->user->name}", $row->summary);
    }

    // ---- cases ---------------------------------------------------------

    public function test_case_level_events_are_recorded_without_a_filing(): void
    {
        $advisor = $this->makeAdvisor();
        $case = $this->makeEngagement();
        $admin = $this->makeUser('admin');

        $this->actingAs($admin)
            ->patch("/admin/engagements/{$case->id}/assign-advisor", ['advisor_id' => $advisor->id])
            ->assertSessionHasNoErrors();
        $this->patch("/admin/engagements/{$case->id}", ['sla_status' => 'at_risk']);

        $assigned = $this->rows($case, 'advisor_assigned')->last();
        $this->assertNull($assigned->service_order_id);
        $this->assertSame($advisor->user->name, $assigned->properties['to']);
        $this->assertSame($admin->id, (int) $assigned->actor_user_id);

        $this->assertSame(
            ['from' => 'on_track', 'to' => 'at_risk'],
            $this->rows($case, 'sla_changed')->last()->properties
        );
    }

    public function test_a_filing_inside_a_case_is_recorded_against_both(): void
    {
        $case = $this->makeEngagement();
        $filing = $this->makeOrder(['engagement' => $case]);

        $row = $this->rows($filing, 'created')->first();

        $this->assertSame($case->id, (int) $row->engagement_id);
        $this->assertSame($filing->id, (int) $row->service_order_id);
    }

    // ---- documents -----------------------------------------------------

    public function test_document_events_are_recorded_against_the_filing_and_its_case(): void
    {
        $advisor = $this->makeAdvisor();
        $case = $this->makeEngagement(null, $advisor);
        $filing = $this->makeOrder(['engagement' => $case, 'advisor_id' => $advisor->id]);
        $client = $filing->client->user;

        $this->actingAs($client);
        $document = $this->makeDocument($filing, ['original_filename' => 'passport.pdf']);

        $uploaded = $this->rows($filing, 'document_uploaded')->last();
        $this->assertSame($client->id, (int) $uploaded->actor_user_id);
        $this->assertSame('client', $uploaded->actor_role);
        $this->assertSame($case->id, (int) $uploaded->engagement_id);
        $this->assertSame('Document uploaded: passport.pdf', $uploaded->summary);

        $this->actingAs($advisor->user)
            ->patch("/admin/my-cases/documents/{$document->id}/reject", ['rejection_reason' => 'Photo is blurry']);

        $rejected = $this->rows($filing, 'document_rejected')->last();
        $this->assertSame('advisor', $rejected->actor_role);
        $this->assertSame('Document rejected: passport.pdf — Photo is blurry', $rejected->summary);

        // The client swaps in a new file: one "replaced" row, not replaced + reopened.
        $this->actingAs($client);
        $document->refresh(); // the advisor's rejection happened in another request
        $document->update(['file_path' => 'documents/test/new.pdf', 'status' => 'pending']);

        $this->assertCount(1, $this->rows($filing, 'document_replaced'));
        $this->assertCount(0, $this->rows($filing, 'document_reopened'));

        $this->actingAs($advisor->user)
            ->patch("/admin/my-cases/documents/{$document->id}/approve");

        $this->assertCount(1, $this->rows($filing, 'document_approved'));
    }

    public function test_putting_a_reviewed_document_back_to_pending_is_a_reopen(): void
    {
        $advisor = $this->makeAdvisor();
        $filing = $this->makeOrder(['advisor_id' => $advisor->id]);
        $document = $this->makeDocument($filing, ['status' => 'approved']);

        $document->update(['status' => 'pending']);

        $this->assertCount(1, $this->rows($filing, 'document_reopened'));
    }

    public function test_a_case_level_document_is_recorded_against_the_case_only(): void
    {
        $case = $this->makeEngagement();

        $this->makeDocument($case);

        $row = $this->rows($case, 'document_uploaded')->last();
        $this->assertSame($case->id, (int) $row->engagement_id);
        $this->assertNull($row->service_order_id);
    }

    // ---- append-only ---------------------------------------------------

    public function test_rows_cannot_be_edited_or_deleted(): void
    {
        $order = $this->makeOrder();
        $row = $this->rows($order, 'created')->first();

        $this->assertFalse($row->update(['event' => 'status_changed']));
        $this->assertFalse($row->delete());

        $this->assertSame('created', $row->fresh()->event);
        $this->assertDatabaseHas('case_activities', ['id' => $row->id]);
    }

    public function test_summaries_read_naturally(): void
    {
        $summary = fn (string $event, array $props = [], bool $order = true) => (new CaseActivity([
            'event' => $event,
            'properties' => $props,
            'service_order_id' => $order ? 1 : null,
        ]))->summary;

        $this->assertSame('Order created', $summary('created'));
        $this->assertSame('Case created', $summary('created', [], false));
        $this->assertSame('Assigned to Ada', $summary('advisor_assigned', ['from' => null, 'to' => 'Ada']));
        $this->assertSame('Unassigned from Ada', $summary('advisor_assigned', ['from' => 'Ada', 'to' => null]));
        $this->assertSame('Notes cleared', $summary('notes_changed', ['from' => 'x', 'to' => '']));
        $this->assertSame('Payment received', $summary('payment_received'));
        $this->assertSame('Payment refunded — marked unpaid again', $summary('payment_refunded'));
    }

    // ---- who can read what --------------------------------------------

    public function test_the_case_owner_sees_the_whole_history_including_case_level_events(): void
    {
        $owner = $this->makeAdvisor();
        $other = $this->makeAdvisor();
        $case = $this->makeEngagement(null, $owner);
        $this->makeOrder(['engagement' => $case, 'advisor_id' => $owner->id]);
        $this->makeOrder(['engagement' => $case, 'advisor_id' => $other->id]);

        $this->actingAs($owner->user)
            ->get("/admin/my-cases/{$case->id}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('case.activity', function ($activity) {
                    $activity = collect($activity);

                    return $activity->contains(fn ($a) => $a['filing'] === null && $a['event'] === 'created')
                        && $activity->pluck('filing')->filter()->unique()->count() === 2;
                })
            );
    }

    public function test_a_partial_advisor_sees_only_their_own_filings_history(): void
    {
        $owner = $this->makeAdvisor();
        $partial = $this->makeAdvisor();
        $case = $this->makeEngagement(null, $owner);
        $mine = $this->makeOrder(['engagement' => $case, 'advisor_id' => $partial->id]);
        $this->makeOrder(['engagement' => $case, 'advisor_id' => $owner->id]);
        $this->makeDocument($this->makeOrder(['engagement' => $case, 'advisor_id' => $owner->id]));

        $this->actingAs($partial->user)
            ->get("/admin/my-cases/{$case->id}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('case.activity', function ($activity) use ($mine) {
                    $activity = collect($activity);

                    // Nothing case-level, and nothing from anyone else's filings.
                    return $activity->isNotEmpty()
                        && $activity->every(fn ($a) => $a['filing'] !== null && str_starts_with($a['filing'], $mine->reference));
                })
            );
    }

    public function test_a_standalone_order_page_shows_its_own_history_newest_first(): void
    {
        $advisor = $this->makeAdvisor();
        $order = $this->makeOrder(['advisor_id' => $advisor->id]);
        $this->makeOrder(['advisor_id' => $advisor->id]); // someone else's noise

        $this->actingAs($advisor->user)
            ->patch("/admin/my-cases/orders/{$order->id}", ['status' => 'completed']);

        $this->get("/admin/my-cases/orders/{$order->id}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('case.activity', function ($activity) use ($order) {
                    $activity = collect($activity);

                    return $activity->isNotEmpty()
                        && $activity->every(fn ($a) => str_starts_with((string) $a['filing'], $order->reference))
                        && $activity->first()['event'] === 'status_changed';
                })
            );
    }

    public function test_admin_pages_receive_the_trail(): void
    {
        $advisor = $this->makeAdvisor();
        $case = $this->makeEngagement(null, $advisor);
        $filing = $this->makeOrder(['engagement' => $case, 'advisor_id' => $advisor->id]);
        $admin = $this->makeUser('admin');

        $this->actingAs($admin)
            ->get("/admin/service-orders/{$filing->id}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->has('activity'));

        $this->get("/admin/engagements/{$case->id}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->has('activity'));
    }
}
