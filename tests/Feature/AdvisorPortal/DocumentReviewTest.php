<?php

namespace Tests\Feature\AdvisorPortal;

use App\Models\CaseActivity;
use App\Models\Document;
use App\Models\DocumentRequest;
use App\Notifications\DocumentsRequestedNotification;
use App\Notifications\DocumentStatusNotification;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

/**
 * Document review beyond approve/reject: reopening a decision, approving a
 * batch, asking the client for one more document (and the client answering
 * it), and telling the client when more documents are needed.
 */
class DocumentReviewTest extends AdvisorPortalTestCase
{
    private function resetNotifications(): void
    {
        Notification::fake();
    }

    private function staffDocument($documentable, array $attributes = []): Document
    {
        $staff = $this->makeUser('staff');

        return $this->makeDocument($documentable, array_merge(['uploaded_by_user_id' => $staff->id], $attributes));
    }

    // ---- reopen --------------------------------------------------------

    public function test_an_approved_or_rejected_document_can_be_reopened_and_its_decision_is_cleared(): void
    {
        $advisor = $this->makeAdvisor();
        $filing = $this->makeOrder(['advisor_id' => $advisor->id]);
        $approved = $this->makeDocument($filing, ['status' => 'approved', 'reviewed_by' => $advisor->id, 'reviewed_at' => now()]);
        $rejected = $this->makeDocument($filing, ['status' => 'rejected', 'rejection_reason' => 'blurry', 'reviewed_by' => $advisor->id]);

        $this->actingAs($advisor->user);

        foreach ([$approved, $rejected] as $document) {
            $this->patch("/admin/my-cases/documents/{$document->id}/reopen")
                ->assertRedirect()
                ->assertSessionHas('status');

            $document->refresh();
            $this->assertSame('pending', $document->status);
            $this->assertNull($document->rejection_reason);
            $this->assertNull($document->reviewed_by);
            $this->assertNull($document->reviewed_at);
        }
    }

    public function test_reopening_is_audited_and_does_not_message_the_client(): void
    {
        $advisor = $this->makeAdvisor();
        $filing = $this->makeOrder(['advisor_id' => $advisor->id]);
        $document = $this->makeDocument($filing, ['status' => 'approved']);
        $this->resetNotifications();

        $this->actingAs($advisor->user)->patch("/admin/my-cases/documents/{$document->id}/reopen");

        $this->assertSame(1, CaseActivity::where('event', 'document_reopened')->where('service_order_id', $filing->id)->count());
        Notification::assertNothingSentTo($filing->client->user);
    }

    public function test_a_document_that_is_already_pending_cannot_be_reopened(): void
    {
        $advisor = $this->makeAdvisor();
        $document = $this->makeDocument($this->makeOrder(['advisor_id' => $advisor->id]));

        $this->actingAs($advisor->user)
            ->patch("/admin/my-cases/documents/{$document->id}/reopen")
            ->assertSessionHas('error');
    }

    public function test_reopening_follows_the_same_access_rules_as_approving(): void
    {
        $owner = $this->makeAdvisor();
        $partial = $this->makeAdvisor();
        $stranger = $this->makeAdvisor();
        $case = $this->makeEngagement(null, $owner);
        $mine = $this->makeOrder(['engagement' => $case, 'advisor_id' => $partial->id]);
        $notMine = $this->makeOrder(['engagement' => $case, 'advisor_id' => $owner->id]);
        $onMine = $this->makeDocument($mine, ['status' => 'approved']);
        $onNotMine = $this->makeDocument($notMine, ['status' => 'approved']);

        $this->actingAs($partial->user);
        $this->patch("/admin/my-cases/documents/{$onMine->id}/reopen")->assertRedirect();
        $this->patch("/admin/my-cases/documents/{$onNotMine->id}/reopen")->assertForbidden();

        $this->actingAs($stranger->user);
        $this->patch("/admin/my-cases/documents/{$onNotMine->id}/reopen")->assertForbidden();

        $this->assertSame('approved', $this->fresh($onNotMine, 'status'));
    }

    public function test_a_client_replacing_a_file_is_no_longer_told_their_document_was_updated_to_pending(): void
    {
        $advisor = $this->makeAdvisor();
        $filing = $this->makeOrder(['advisor_id' => $advisor->id]);
        $document = $this->makeDocument($filing, ['status' => 'rejected', 'rejection_reason' => 'blurry']);
        $this->resetNotifications();

        $document->update(['file_path' => 'documents/test/new.pdf', 'status' => 'pending']);

        Notification::assertNotSentTo($filing->client->user, DocumentStatusNotification::class);
    }

    public function test_approving_and_rejecting_still_notify_the_client(): void
    {
        $advisor = $this->makeAdvisor();
        $filing = $this->makeOrder(['advisor_id' => $advisor->id]);
        $a = $this->makeDocument($filing);
        $b = $this->makeDocument($filing);
        $this->resetNotifications();

        $this->actingAs($advisor->user);
        $this->patch("/admin/my-cases/documents/{$a->id}/approve");
        $this->patch("/admin/my-cases/documents/{$b->id}/reject", ['rejection_reason' => 'Expired']);

        Notification::assertSentToTimes($filing->client->user, DocumentStatusNotification::class, 2);
    }

    // ---- bulk approve ----------------------------------------------------

    public function test_the_owner_approves_every_pending_client_document_on_the_case(): void
    {
        $owner = $this->makeAdvisor();
        $other = $this->makeAdvisor();
        $case = $this->makeEngagement(null, $owner);
        $a = $this->makeOrder(['engagement' => $case, 'advisor_id' => $owner->id]);
        $b = $this->makeOrder(['engagement' => $case, 'advisor_id' => $other->id]);

        $docs = [
            $this->makeDocument($a),
            $this->makeDocument($a),
            $this->makeDocument($b),
            $this->makeDocument($case), // case-level
        ];
        $alreadyRejected = $this->makeDocument($a, ['status' => 'rejected', 'rejection_reason' => 'x']);
        $staffProvided = $this->staffDocument($a);

        $this->actingAs($owner->user)
            ->patch("/admin/my-cases/{$case->id}/documents/approve-pending")
            ->assertSessionHas('status', '4 documents approved.');

        foreach ($docs as $document) {
            $this->assertSame('approved', $this->fresh($document, 'status'));
            $this->assertSame($owner->id, (int) $this->fresh($document, 'reviewed_by'));
        }
        // Not pending, or nothing to review: left alone.
        $this->assertSame('rejected', $this->fresh($alreadyRejected, 'status'));
        $this->assertSame('pending', $this->fresh($staffProvided, 'status'));
    }

    public function test_a_partial_advisor_only_approves_documents_on_their_own_filings(): void
    {
        $owner = $this->makeAdvisor();
        $partial = $this->makeAdvisor();
        $case = $this->makeEngagement(null, $owner);
        $mine = $this->makeOrder(['engagement' => $case, 'advisor_id' => $partial->id]);
        $theirs = $this->makeOrder(['engagement' => $case, 'advisor_id' => $owner->id]);
        $onMine = $this->makeDocument($mine);
        $onTheirs = $this->makeDocument($theirs);
        $onCase = $this->makeDocument($case);

        $this->actingAs($partial->user)
            ->patch("/admin/my-cases/{$case->id}/documents/approve-pending")
            ->assertSessionHas('status');

        $this->assertSame('approved', $this->fresh($onMine, 'status'));
        $this->assertSame('pending', $this->fresh($onTheirs, 'status'));
        $this->assertSame('pending', $this->fresh($onCase, 'status'));
    }

    public function test_an_uninvolved_advisor_cannot_bulk_approve(): void
    {
        $owner = $this->makeAdvisor();
        $stranger = $this->makeAdvisor();
        $case = $this->makeEngagement(null, $owner);
        $filing = $this->makeOrder(['engagement' => $case, 'advisor_id' => $owner->id]);
        $document = $this->makeDocument($filing);
        $standalone = $this->makeOrder(['advisor_id' => $owner->id]);

        $this->actingAs($stranger->user);
        $this->patch("/admin/my-cases/{$case->id}/documents/approve-pending")->assertForbidden();
        $this->patch("/admin/my-cases/orders/{$standalone->id}/documents/approve-pending")->assertForbidden();

        $this->assertSame('pending', $this->fresh($document, 'status'));
    }

    public function test_bulk_approving_a_standalone_order_and_with_nothing_waiting(): void
    {
        $advisor = $this->makeAdvisor();
        $order = $this->makeOrder(['advisor_id' => $advisor->id]);
        $a = $this->makeDocument($order);
        $b = $this->makeDocument($order);

        $this->actingAs($advisor->user)
            ->patch("/admin/my-cases/orders/{$order->id}/documents/approve-pending")
            ->assertSessionHas('status', '2 documents approved.');

        $this->assertSame('approved', $this->fresh($a, 'status'));
        $this->assertSame('approved', $this->fresh($b, 'status'));

        $this->patch("/admin/my-cases/orders/{$order->id}/documents/approve-pending")
            ->assertSessionHas('status', 'No documents are waiting for review.');
    }

    public function test_each_bulk_approved_document_notifies_the_client_and_is_audited(): void
    {
        $advisor = $this->makeAdvisor();
        $order = $this->makeOrder(['advisor_id' => $advisor->id]);
        $this->makeDocument($order);
        $this->makeDocument($order);
        $this->resetNotifications();

        $this->actingAs($advisor->user)->patch("/admin/my-cases/orders/{$order->id}/documents/approve-pending");

        Notification::assertSentToTimes($order->client->user, DocumentStatusNotification::class, 2);
        $this->assertSame(2, CaseActivity::where('event', 'document_approved')->where('service_order_id', $order->id)->count());
    }

    // ---- asking the client for a document -------------------------------

    public function test_an_advisor_can_ask_the_client_for_a_document_on_a_filing(): void
    {
        $owner = $this->makeAdvisor();
        $case = $this->makeEngagement(null, $owner);
        $filing = $this->makeOrder(['engagement' => $case, 'advisor_id' => $owner->id]);
        $this->resetNotifications();

        $this->actingAs($owner->user)
            ->post("/admin/my-cases/{$case->id}/document-requests", [
                'label' => 'Proof of address',
                'note' => 'A utility bill from the last 3 months',
                'service_order_id' => $filing->id,
            ])
            ->assertSessionHasNoErrors()
            ->assertSessionHas('status');

        $request = DocumentRequest::firstOrFail();
        $this->assertSame('open', $request->status);
        $this->assertSame('Proof of address', $request->label);
        $this->assertSame($filing->id, (int) $request->documentable_id);
        $this->assertSame($filing->client_id, (int) $request->client_id);
        $this->assertSame($owner->user_id, (int) $request->requested_by_user_id);

        Notification::assertSentTo(
            $filing->client->user,
            DocumentsRequestedNotification::class,
            fn ($n) => str_contains($n->headline, 'Proof of address') && $n->note === 'A utility bill from the last 3 months'
        );

        $row = CaseActivity::where('event', 'document_requested')->firstOrFail();
        $this->assertSame($filing->id, (int) $row->service_order_id);
        $this->assertSame('Document requested from client: Proof of address', $row->summary);
    }

    public function test_only_the_owner_can_ask_for_a_case_wide_document(): void
    {
        $owner = $this->makeAdvisor();
        $partial = $this->makeAdvisor();
        $case = $this->makeEngagement(null, $owner);
        $this->makeOrder(['engagement' => $case, 'advisor_id' => $partial->id]);

        $this->actingAs($partial->user)
            ->post("/admin/my-cases/{$case->id}/document-requests", ['label' => 'Board resolution'])
            ->assertForbidden();

        $this->actingAs($owner->user)
            ->post("/admin/my-cases/{$case->id}/document-requests", ['label' => 'Board resolution'])
            ->assertSessionHasNoErrors();

        $this->assertSame(1, DocumentRequest::count());
        $this->assertNull(CaseActivity::where('event', 'document_requested')->first()->service_order_id);
    }

    public function test_a_partial_advisor_cannot_ask_on_a_filing_that_is_not_theirs(): void
    {
        $owner = $this->makeAdvisor();
        $partial = $this->makeAdvisor();
        $case = $this->makeEngagement(null, $owner);
        $mine = $this->makeOrder(['engagement' => $case, 'advisor_id' => $partial->id]);
        $notMine = $this->makeOrder(['engagement' => $case, 'advisor_id' => $owner->id]);

        $this->actingAs($partial->user);
        $this->post("/admin/my-cases/{$case->id}/document-requests", ['label' => 'X', 'service_order_id' => $notMine->id])->assertForbidden();
        $this->post("/admin/my-cases/{$case->id}/document-requests", ['label' => 'X', 'service_order_id' => $mine->id])->assertSessionHasNoErrors();

        $this->assertSame(1, DocumentRequest::count());
    }

    public function test_an_advisor_can_ask_on_their_standalone_order_but_nobody_elses(): void
    {
        $advisor = $this->makeAdvisor();
        $stranger = $this->makeAdvisor();
        $order = $this->makeOrder(['advisor_id' => $advisor->id]);

        $this->actingAs($stranger->user)
            ->post("/admin/my-cases/orders/{$order->id}/document-requests", ['label' => 'Passport'])
            ->assertForbidden();

        $this->actingAs($advisor->user)
            ->post("/admin/my-cases/orders/{$order->id}/document-requests", ['label' => 'Passport'])
            ->assertSessionHasNoErrors();

        $this->assertSame(1, DocumentRequest::where('documentable_id', $order->id)->count());
    }

    public function test_a_label_is_required_and_duplicates_and_closed_work_are_refused(): void
    {
        $advisor = $this->makeAdvisor();
        $order = $this->makeOrder(['advisor_id' => $advisor->id]);
        $done = $this->makeOrder(['advisor_id' => $advisor->id, 'status' => 'completed']);

        $this->actingAs($advisor->user);

        $this->post("/admin/my-cases/orders/{$order->id}/document-requests", ['label' => ''])
            ->assertSessionHasErrors('label');

        $this->post("/admin/my-cases/orders/{$order->id}/document-requests", ['label' => 'Passport']);
        $this->post("/admin/my-cases/orders/{$order->id}/document-requests", ['label' => ' passport '])
            ->assertSessionHas('error');

        $this->post("/admin/my-cases/orders/{$done->id}/document-requests", ['label' => 'Passport'])
            ->assertSessionHas('error');

        $this->assertSame(1, DocumentRequest::count());
    }

    public function test_an_advisor_can_cancel_their_open_request_but_not_someone_elses(): void
    {
        $advisor = $this->makeAdvisor();
        $stranger = $this->makeAdvisor();
        $order = $this->makeOrder(['advisor_id' => $advisor->id]);
        $request = Model::unguarded(fn () => DocumentRequest::create([
            'client_id' => $order->client_id,
            'documentable_type' => $order::class,
            'documentable_id' => $order->id,
            'label' => 'Passport',
            'status' => 'open',
        ]));

        $this->actingAs($stranger->user)->delete("/admin/my-cases/document-requests/{$request->id}")->assertForbidden();
        $this->assertSame('open', $this->fresh($request, 'status'));

        $this->actingAs($advisor->user)->delete("/admin/my-cases/document-requests/{$request->id}")->assertSessionHas('status');
        $this->assertSame('cancelled', $this->fresh($request, 'status'));

        $this->delete("/admin/my-cases/document-requests/{$request->id}")->assertSessionHas('error');
        $this->assertSame(1, CaseActivity::where('event', 'document_request_cancelled')->count());
    }

    public function test_the_case_page_lists_open_requests_for_the_right_advisor(): void
    {
        $owner = $this->makeAdvisor();
        $partial = $this->makeAdvisor();
        $case = $this->makeEngagement(null, $owner);
        $ownersFiling = $this->makeOrder(['engagement' => $case, 'advisor_id' => $owner->id]);
        $this->makeOrder(['engagement' => $case, 'advisor_id' => $partial->id]);

        $this->actingAs($owner->user);
        $this->post("/admin/my-cases/{$case->id}/document-requests", ['label' => 'Case-wide thing']);
        $this->post("/admin/my-cases/{$case->id}/document-requests", ['label' => 'Filing thing', 'service_order_id' => $ownersFiling->id]);

        $this->get("/admin/my-cases/{$case->id}")
            ->assertInertia(fn (Assert $page) => $page
                ->has('case.case_requests', 1)
                ->where('case.case_requests.0.label', 'Case-wide thing')
                ->whereNot('case.urls.request_case_document', null)
            );

        // The partial advisor sees neither the case-wide ask nor the owner's filing's.
        $this->actingAs($partial->user)
            ->get("/admin/my-cases/{$case->id}")
            ->assertInertia(fn (Assert $page) => $page
                ->has('case.case_requests', 0)
                ->where('case.urls.request_case_document', null)
                ->where('case.service_orders.0.requests', [])
            );
    }

    // ---- the client answering ---------------------------------------------

    private function openRequestFor($documentable, string $label = 'Proof of address'): DocumentRequest
    {
        return Model::unguarded(fn () => DocumentRequest::create([
            'client_id' => $documentable->client_id,
            'documentable_type' => $documentable::class,
            'documentable_id' => $documentable->id,
            'label' => $label,
            'status' => 'open',
        ]));
    }

    private function clientUploads($user, array $payload)
    {
        Storage::fake('local');

        return $this->actingAs($user)->post('/portal/documents', array_merge([
            'file' => UploadedFile::fake()->create('proof.pdf', 100, 'application/pdf'),
        ], $payload));
    }

    public function test_the_clients_upload_fulfils_the_request_and_is_labelled_by_it(): void
    {
        $advisor = $this->makeAdvisor();
        $filing = $this->makeOrder(['advisor_id' => $advisor->id]);
        $request = $this->openRequestFor($filing);
        $this->resetNotifications();

        $this->clientUploads($filing->client->user, [
            'documentable_type' => 'service-order',
            'documentable_id' => $filing->id,
            'type' => 'other',
            'description' => 'ignored — the request decides',
            'document_request_id' => $request->id,
        ])->assertSessionHasNoErrors();

        $request->refresh();
        $this->assertSame('fulfilled', $request->status);
        $this->assertNotNull($request->fulfilled_at);

        $document = Document::findOrFail($request->fulfilled_document_id);
        $this->assertSame('other', $document->type);
        $this->assertSame('Proof of address', $document->description);
        $this->assertSame('pending', $document->status);

        $this->assertSame(1, CaseActivity::where('event', 'document_request_fulfilled')->where('service_order_id', $filing->id)->count());
        // The advisor hears about the upload the normal way.
        Notification::assertSentTo($advisor->user, \App\Notifications\ClientDocumentReceivedNotification::class);
    }

    public function test_a_request_cannot_be_answered_against_something_else_or_by_someone_else(): void
    {
        $filing = $this->makeOrder();
        $other = $this->makeOrder();
        $request = $this->openRequestFor($filing);

        // A different filing of the same client... (same client id, wrong target)
        $sameClientOther = $this->makeOrder(['client_id' => $filing->client_id]);
        $this->clientUploads($filing->client->user, [
            'documentable_type' => 'service-order',
            'documentable_id' => $sameClientOther->id,
            'type' => 'other',
            'document_request_id' => $request->id,
        ])->assertNotFound();

        // ...and another client altogether.
        $this->clientUploads($other->client->user, [
            'documentable_type' => 'service-order',
            'documentable_id' => $other->id,
            'type' => 'other',
            'document_request_id' => $request->id,
        ])->assertNotFound();

        $this->assertSame('open', $this->fresh($request, 'status'));
    }

    public function test_a_closed_request_cannot_be_answered_again(): void
    {
        $filing = $this->makeOrder();
        $request = $this->openRequestFor($filing);
        $request->update(['status' => 'cancelled']);

        $this->clientUploads($filing->client->user, [
            'documentable_type' => 'service-order',
            'documentable_id' => $filing->id,
            'type' => 'other',
            'document_request_id' => $request->id,
        ])->assertNotFound();
    }

    public function test_the_client_order_page_receives_their_open_requests(): void
    {
        $filing = $this->makeOrder();
        $this->openRequestFor($filing, 'Proof of address');
        $this->openRequestFor($this->makeOrder(), "Someone else's");

        $this->actingAs($filing->client->user)
            ->get("/portal/services/orders/{$filing->id}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('document_requests', 1)
                ->where('document_requests.0.label', 'Proof of address')
                ->where('document_requests.0.documentable_type', 'service-order')
            );
    }

    // ---- documents required -------------------------------------------------

    public function test_raising_documents_required_tells_the_client_once(): void
    {
        $advisor = $this->makeAdvisor();
        $order = $this->makeOrder(['advisor_id' => $advisor->id]);
        $this->resetNotifications();

        $this->actingAs($advisor->user);
        $this->patch("/admin/my-cases/orders/{$order->id}", ['documents_required' => 3]);
        $this->patch("/admin/my-cases/orders/{$order->id}", ['documents_required' => 4]);

        // Two edits in a row are one message.
        Notification::assertSentToTimes($order->client->user, DocumentsRequestedNotification::class, 1);
        Notification::assertSentTo(
            $order->client->user,
            DocumentsRequestedNotification::class,
            fn ($n) => str_contains($n->headline, '3 documents')
        );
    }

    public function test_lowering_it_or_changing_closed_work_says_nothing(): void
    {
        $advisor = $this->makeAdvisor();
        $open = $this->makeOrder(['advisor_id' => $advisor->id, 'details' => ['documents_required' => 5]]);
        $closed = $this->makeOrder(['advisor_id' => $advisor->id, 'status' => 'completed']);
        $this->resetNotifications();

        $this->actingAs($advisor->user);
        $this->patch("/admin/my-cases/orders/{$open->id}", ['documents_required' => 2]);
        $this->patch("/admin/my-cases/orders/{$closed->id}", ['documents_required' => 4]);

        Notification::assertNothingSentTo($open->client->user);
        Notification::assertNothingSentTo($closed->client->user);
    }
}
