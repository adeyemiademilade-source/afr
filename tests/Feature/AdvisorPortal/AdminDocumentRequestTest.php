<?php

namespace Tests\Feature\AdvisorPortal;

use App\Models\CaseActivity;
use App\Models\DocumentRequest;
use App\Notifications\DocumentsRequestedNotification;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Notification;
use Database\Seeders\ModuleSeeder;
use Inertia\Testing\AssertableInertia as Assert;

/**
 * Admin and staff asking the client for one more document — the same
 * requests, rules and client experience advisors already have.
 */
class AdminDocumentRequestTest extends AdvisorPortalTestCase
{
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

    public function test_admin_can_ask_for_a_document_on_a_filing_and_the_client_is_told(): void
    {
        $advisor = $this->makeAdvisor();
        $case = $this->makeEngagement(null, $advisor);
        $filing = $this->makeOrder(['engagement' => $case, 'advisor_id' => $advisor->id]);
        $admin = $this->makeUser('admin');
        Notification::fake();

        $this->actingAs($admin)
            ->post("/admin/engagements/{$case->id}/document-requests", [
                'label' => 'Proof of address',
                'note' => 'A utility bill from the last 3 months',
                'service_order_id' => $filing->id,
            ])
            ->assertSessionHasNoErrors()
            ->assertSessionHas('status');

        $request = DocumentRequest::firstOrFail();
        $this->assertSame('open', $request->status);
        $this->assertSame($filing->id, (int) $request->documentable_id);
        $this->assertSame($filing->client_id, (int) $request->client_id);
        $this->assertSame($admin->id, (int) $request->requested_by_user_id);

        Notification::assertSentTo(
            $filing->client->user,
            DocumentsRequestedNotification::class,
            fn ($n) => str_contains($n->headline, 'We need a document from you: Proof of address')
                && $n->note === 'A utility bill from the last 3 months'
        );

        $row = CaseActivity::where('event', 'document_requested')->firstOrFail();
        $this->assertSame($admin->id, (int) $row->actor_user_id);
        $this->assertSame('admin', $row->actor_role);
        $this->assertSame($filing->id, (int) $row->service_order_id);
    }

    public function test_admin_can_ask_for_a_case_wide_document_and_staff_can_too(): void
    {
        // Staff reach engagements through the module table, which is empty under RefreshDatabase.
        $this->seed(ModuleSeeder::class);

        $case = $this->makeEngagement();
        $this->makeOrder(['engagement' => $case]);

        $this->actingAs($this->makeUser('staff'))
            ->post("/admin/engagements/{$case->id}/document-requests", ['label' => 'Board resolution'])
            ->assertSessionHasNoErrors();

        $request = DocumentRequest::firstOrFail();
        $this->assertSame($case->id, (int) $request->documentable_id);
        $this->assertSame(\App\Models\Engagement::class, $request->documentable_type);
        $this->assertNull(CaseActivity::where('event', 'document_requested')->first()->service_order_id);
    }

    public function test_a_filing_from_another_case_is_refused(): void
    {
        $case = $this->makeEngagement();
        $foreign = $this->makeOrder(['engagement' => $this->makeEngagement()]);

        $this->actingAs($this->makeUser('admin'))
            ->post("/admin/engagements/{$case->id}/document-requests", ['label' => 'X', 'service_order_id' => $foreign->id])
            ->assertSessionHasErrors('service_order_id');

        $this->assertSame(0, DocumentRequest::count());
    }

    public function test_admin_can_ask_on_a_standalone_order(): void
    {
        $order = $this->makeOrder();

        $this->actingAs($this->makeUser('admin'))
            ->post("/admin/service-orders/{$order->id}/document-requests", ['label' => 'Passport'])
            ->assertSessionHasNoErrors();

        $this->assertSame(1, DocumentRequest::where('documentable_id', $order->id)->count());
    }

    public function test_vendors_and_clients_cannot_ask_for_documents(): void
    {
        $case = $this->makeEngagement();
        $order = $this->makeOrder();

        foreach (['vendor', 'client'] as $role) {
            $this->actingAs($this->makeUser($role));
            $this->post("/admin/engagements/{$case->id}/document-requests", ['label' => 'x'])->assertForbidden();
            $this->post("/admin/service-orders/{$order->id}/document-requests", ['label' => 'x'])->assertForbidden();
        }

        $this->assertSame(0, DocumentRequest::count());
    }

    public function test_the_same_rules_as_advisors_apply(): void
    {
        $order = $this->makeOrder();
        $done = $this->makeOrder(['status' => 'completed']);
        $this->actingAs($this->makeUser('admin'));

        $this->post("/admin/service-orders/{$order->id}/document-requests", ['label' => ''])->assertSessionHasErrors('label');

        $this->post("/admin/service-orders/{$order->id}/document-requests", ['label' => 'Passport']);
        $this->post("/admin/service-orders/{$order->id}/document-requests", ['label' => ' passport '])->assertSessionHas('error');
        $this->post("/admin/service-orders/{$done->id}/document-requests", ['label' => 'Passport'])->assertSessionHas('error');

        $this->assertSame(1, DocumentRequest::count());
    }

    public function test_admin_can_cancel_a_request_through_its_own_case_or_order_only(): void
    {
        $case = $this->makeEngagement();
        $filing = $this->makeOrder(['engagement' => $case]);
        $otherCase = $this->makeEngagement();
        $standalone = $this->makeOrder();
        $onFiling = $this->openRequestFor($filing, 'On the filing');
        $onStandalone = $this->openRequestFor($standalone, 'On the order');

        $this->actingAs($this->makeUser('admin'));

        // Wrong parent: not found, nothing changes.
        $this->delete("/admin/engagements/{$otherCase->id}/document-requests/{$onFiling->id}")->assertNotFound();
        $this->delete("/admin/service-orders/{$filing->id}/document-requests/{$onStandalone->id}")->assertNotFound();
        $this->assertSame('open', $this->fresh($onFiling, 'status'));

        // Right parent: a filing's request can be cancelled from its case page.
        $this->delete("/admin/engagements/{$case->id}/document-requests/{$onFiling->id}")->assertSessionHas('status');
        $this->delete("/admin/service-orders/{$standalone->id}/document-requests/{$onStandalone->id}")->assertSessionHas('status');

        $this->assertSame('cancelled', $this->fresh($onFiling, 'status'));
        $this->assertSame('cancelled', $this->fresh($onStandalone, 'status'));
        $this->assertSame(2, CaseActivity::where('event', 'document_request_cancelled')->count());

        // Already closed.
        $this->delete("/admin/service-orders/{$standalone->id}/document-requests/{$onStandalone->id}")->assertSessionHas('error');
    }

    public function test_vendors_cannot_cancel_requests(): void
    {
        $order = $this->makeOrder();
        $request = $this->openRequestFor($order);

        $this->actingAs($this->makeUser('vendor'))
            ->delete("/admin/service-orders/{$order->id}/document-requests/{$request->id}")
            ->assertForbidden();

        $this->assertSame('open', $this->fresh($request, 'status'));
    }

    public function test_the_admin_pages_list_open_requests_with_the_filing_they_are_about(): void
    {
        $case = $this->makeEngagement();
        $filing = $this->makeOrder(['engagement' => $case]);
        $this->openRequestFor($case, 'Case-wide thing');
        $this->openRequestFor($filing, 'Filing thing');
        $closed = $this->openRequestFor($filing, 'Already answered');
        $closed->update(['status' => 'fulfilled']);
        $this->openRequestFor($this->makeOrder(), 'Someone else\'s');

        $this->actingAs($this->makeUser('admin'))
            ->get("/admin/engagements/{$case->id}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('can_request_documents', true)
                ->has('document_requests', 2)
                ->where('document_requests', fn ($r) => collect($r)->pluck('label')->sort()->values()->all() === ['Case-wide thing', 'Filing thing']
                    && str_starts_with((string) collect($r)->firstWhere('label', 'Filing thing')['filing'], $filing->reference)
                    && collect($r)->firstWhere('label', 'Case-wide thing')['filing'] === null));

        $this->get("/admin/service-orders/{$filing->id}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('can_request_documents', true)
                ->has('document_requests', 1)
                ->where('document_requests.0.label', 'Filing thing'));
    }

    public function test_an_advisor_sees_what_admin_asked_for_and_can_withdraw_it(): void
    {
        $advisor = $this->makeAdvisor();
        $case = $this->makeEngagement(null, $advisor);
        $filing = $this->makeOrder(['engagement' => $case, 'advisor_id' => $advisor->id]);

        $this->actingAs($this->makeUser('admin'))
            ->post("/admin/engagements/{$case->id}/document-requests", ['label' => 'Proof of address', 'service_order_id' => $filing->id]);

        $request = DocumentRequest::firstOrFail();

        $this->actingAs($advisor->user)
            ->get("/admin/my-cases/{$case->id}")
            ->assertInertia(fn (Assert $page) => $page
                ->where('case.service_orders.0.requests.0.label', 'Proof of address'));

        $this->delete("/admin/my-cases/document-requests/{$request->id}")->assertSessionHas('status');
        $this->assertSame('cancelled', $this->fresh($request, 'status'));
    }
}
