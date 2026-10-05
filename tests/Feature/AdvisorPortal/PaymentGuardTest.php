<?php

namespace Tests\Feature\AdvisorPortal;

/**
 * An advisor can't push unpaid work through: no starting or completing an
 * unpaid filing, and "resolve" is all-or-nothing and warns about documents
 * still waiting on review.
 */
class PaymentGuardTest extends AdvisorPortalTestCase
{
    public function test_an_unpaid_filing_cannot_have_its_status_changed(): void
    {
        $advisor = $this->makeAdvisor();
        $case = $this->makeEngagement(null, $advisor);
        $filing = $this->unpaidOrder(['engagement' => $case, 'advisor_id' => $advisor->id]);

        foreach (['in_progress', 'completed'] as $status) {
            $this->actingAs($advisor->user)
                ->patch("/admin/my-cases/{$case->id}/service-orders/{$filing->id}", ['status' => $status])
                ->assertSessionHasErrors('status');
        }

        $this->assertSame('pending_payment', $this->fresh($filing, 'status'));
    }

    public function test_an_unpaid_standalone_order_cannot_have_its_status_changed(): void
    {
        $advisor = $this->makeAdvisor();
        $order = $this->unpaidOrder(['advisor_id' => $advisor->id]);

        $this->actingAs($advisor->user)
            ->patch("/admin/my-cases/orders/{$order->id}", ['status' => 'in_progress'])
            ->assertSessionHasErrors('status');

        $this->assertSame('pending_payment', $this->fresh($order, 'status'));
    }

    public function test_notes_and_documents_required_can_still_be_saved_on_an_unpaid_filing(): void
    {
        $advisor = $this->makeAdvisor();
        $order = $this->unpaidOrder(['advisor_id' => $advisor->id]);

        $this->actingAs($advisor->user)
            ->patch("/admin/my-cases/orders/{$order->id}", ['notes' => 'Waiting on payment', 'documents_required' => 3])
            ->assertSessionHasNoErrors();

        $order->refresh();
        $this->assertSame('Waiting on payment', $order->notes);
        $this->assertSame(3, $order->details['documents_required']);
        $this->assertSame('pending_payment', $order->status);
    }

    public function test_an_advisor_cannot_reopen_a_cancelled_filing(): void
    {
        $advisor = $this->makeAdvisor();
        $order = $this->makeOrder(['advisor_id' => $advisor->id, 'status' => 'cancelled']);

        $this->actingAs($advisor->user)
            ->patch("/admin/my-cases/orders/{$order->id}", ['status' => 'in_progress'])
            ->assertSessionHasErrors('status');

        $this->assertSame('cancelled', $this->fresh($order, 'status'));
    }

    public function test_a_paid_filing_can_be_completed_and_reopened(): void
    {
        $advisor = $this->makeAdvisor();
        $order = $this->makeOrder(['advisor_id' => $advisor->id]);

        $this->actingAs($advisor->user)
            ->patch("/admin/my-cases/orders/{$order->id}", ['status' => 'completed'])
            ->assertSessionHasNoErrors();
        $this->assertSame('completed', $this->fresh($order, 'status'));

        $this->patch("/admin/my-cases/orders/{$order->id}", ['status' => 'in_progress'])
            ->assertSessionHasNoErrors();
        $this->assertSame('in_progress', $this->fresh($order, 'status'));
    }

    public function test_the_status_can_only_be_set_to_in_progress_or_completed(): void
    {
        $advisor = $this->makeAdvisor();
        $order = $this->makeOrder(['advisor_id' => $advisor->id]);

        foreach (['cancelled', 'pending_payment'] as $status) {
            $this->actingAs($advisor->user)
                ->patch("/admin/my-cases/orders/{$order->id}", ['status' => $status])
                ->assertSessionHasErrors('status');
        }

        $this->assertSame('in_progress', $this->fresh($order, 'status'));
    }

    public function test_resolve_completes_nothing_while_any_filing_is_unpaid(): void
    {
        $owner = $this->makeAdvisor();
        $case = $this->makeEngagement(null, $owner);
        $paid = $this->makeOrder(['engagement' => $case, 'advisor_id' => $owner->id]);
        $unpaid = $this->unpaidOrder(['engagement' => $case, 'advisor_id' => $owner->id]);

        $this->actingAs($owner->user)
            ->patch("/admin/my-cases/{$case->id}/resolve")
            ->assertSessionHas('error');

        // All-or-nothing: the paid filing must not be completed either.
        $this->assertSame('in_progress', $this->fresh($paid, 'status'));
        $this->assertSame('pending_payment', $this->fresh($unpaid, 'status'));
        $this->assertNull($this->fresh($case, 'completed_at'));
    }

    public function test_the_error_names_the_unpaid_filings(): void
    {
        $owner = $this->makeAdvisor();
        $case = $this->makeEngagement(null, $owner);
        $unpaid = $this->unpaidOrder(['engagement' => $case, 'advisor_id' => $owner->id]);

        $this->actingAs($owner->user)
            ->patch("/admin/my-cases/{$case->id}/resolve")
            ->assertSessionHas('error', fn ($message) => str_contains($message, $unpaid->reference));
    }

    public function test_resolve_completes_every_paid_open_filing_and_skips_cancelled_ones(): void
    {
        $owner = $this->makeAdvisor();
        $case = $this->makeEngagement(null, $owner);
        $a = $this->makeOrder(['engagement' => $case, 'advisor_id' => $owner->id]);
        $b = $this->makeOrder(['engagement' => $case, 'advisor_id' => $owner->id]);
        $cancelled = $this->makeOrder(['engagement' => $case, 'status' => 'cancelled', 'paid' => false]);

        $this->actingAs($owner->user)
            ->patch("/admin/my-cases/{$case->id}/resolve")
            ->assertSessionHas('status');

        $this->assertSame('completed', $this->fresh($a, 'status'));
        $this->assertSame('completed', $this->fresh($b, 'status'));
        $this->assertSame('cancelled', $this->fresh($cancelled, 'status'));
        $this->assertNotNull($this->fresh($case, 'completed_at'));
    }

    public function test_an_unpaid_filing_that_is_already_cancelled_does_not_block_resolve(): void
    {
        $owner = $this->makeAdvisor();
        $case = $this->makeEngagement(null, $owner);
        $paid = $this->makeOrder(['engagement' => $case, 'advisor_id' => $owner->id]);
        $this->makeOrder(['engagement' => $case, 'status' => 'cancelled', 'paid' => false]);

        $this->actingAs($owner->user)->patch("/admin/my-cases/{$case->id}/resolve");

        $this->assertSame('completed', $this->fresh($paid, 'status'));
    }

    public function test_resolve_warns_about_documents_pending_review_unless_acknowledged(): void
    {
        $owner = $this->makeAdvisor();
        $case = $this->makeEngagement(null, $owner);
        $filing = $this->makeOrder(['engagement' => $case, 'advisor_id' => $owner->id]);
        $this->makeDocument($filing, ['status' => 'pending']);

        $this->actingAs($owner->user)
            ->patch("/admin/my-cases/{$case->id}/resolve")
            ->assertSessionHas('error');
        $this->assertSame('in_progress', $this->fresh($filing, 'status'));

        $this->patch("/admin/my-cases/{$case->id}/resolve", ['acknowledge_documents' => true])
            ->assertSessionHas('status');
        $this->assertSame('completed', $this->fresh($filing, 'status'));
    }

    public function test_rejected_and_case_level_documents_also_need_acknowledging(): void
    {
        $owner = $this->makeAdvisor();
        $case = $this->makeEngagement(null, $owner);
        $filing = $this->makeOrder(['engagement' => $case, 'advisor_id' => $owner->id]);
        $this->makeDocument($filing, ['status' => 'approved']);
        $this->makeDocument($case, ['status' => 'rejected', 'rejection_reason' => 'blurry']);

        $this->actingAs($owner->user)
            ->patch("/admin/my-cases/{$case->id}/resolve")
            ->assertSessionHas('error');

        $this->assertSame('in_progress', $this->fresh($filing, 'status'));
    }

    public function test_approved_documents_do_not_block_resolve(): void
    {
        $owner = $this->makeAdvisor();
        $case = $this->makeEngagement(null, $owner);
        $filing = $this->makeOrder(['engagement' => $case, 'advisor_id' => $owner->id]);
        $this->makeDocument($filing, ['status' => 'approved']);

        $this->actingAs($owner->user)
            ->patch("/admin/my-cases/{$case->id}/resolve")
            ->assertSessionHas('status');

        $this->assertSame('completed', $this->fresh($filing, 'status'));
    }

    public function test_a_partial_advisor_only_completes_their_own_filings_and_is_not_blocked_by_others(): void
    {
        $owner = $this->makeAdvisor();
        $partial = $this->makeAdvisor();
        $case = $this->makeEngagement(null, $owner);
        $mine = $this->makeOrder(['engagement' => $case, 'advisor_id' => $partial->id]);
        $ownersUnpaid = $this->unpaidOrder(['engagement' => $case, 'advisor_id' => $owner->id]);

        $this->actingAs($partial->user)
            ->patch("/admin/my-cases/{$case->id}/resolve")
            ->assertSessionHas('status');

        $this->assertSame('completed', $this->fresh($mine, 'status'));
        $this->assertSame('pending_payment', $this->fresh($ownersUnpaid, 'status'));
        // Only the owner closes the case itself.
        $this->assertNull($this->fresh($case, 'completed_at'));
    }

    public function test_a_standalone_order_is_guarded_the_same_way(): void
    {
        $advisor = $this->makeAdvisor();
        $unpaid = $this->unpaidOrder(['advisor_id' => $advisor->id]);
        $paid = $this->makeOrder(['advisor_id' => $advisor->id]);

        $this->actingAs($advisor->user)
            ->patch("/admin/my-cases/orders/{$unpaid->id}/resolve")
            ->assertSessionHas('error');
        $this->assertSame('pending_payment', $this->fresh($unpaid, 'status'));

        $this->patch("/admin/my-cases/orders/{$paid->id}/resolve")->assertSessionHas('status');
        $this->assertSame('completed', $this->fresh($paid, 'status'));
    }

    public function test_a_cancelled_standalone_order_cannot_be_resolved(): void
    {
        $advisor = $this->makeAdvisor();
        $order = $this->makeOrder(['advisor_id' => $advisor->id, 'status' => 'cancelled']);

        $this->actingAs($advisor->user)
            ->patch("/admin/my-cases/orders/{$order->id}/resolve")
            ->assertSessionHas('error');

        $this->assertSame('cancelled', $this->fresh($order, 'status'));
    }
}
