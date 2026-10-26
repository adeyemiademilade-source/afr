<?php

namespace Tests\Feature\AdvisorPortal;

use App\Models\Payment;
use Illuminate\Database\Eloquent\Model;
use Inertia\Testing\AssertableInertia as Assert;

/**
 * Admin > Clients > show: one client's cases, standalone orders, payments,
 * documents and obligations in one place.
 */
class AdminClientShowTest extends AdvisorPortalTestCase
{
    private function show($client)
    {
        return $this->actingAs($this->makeUser('admin'))->get(route('admin.clients.show', $client));
    }

    public function test_cases_and_standalone_orders_are_listed_separately(): void
    {
        $client = $this->makeClient();
        $engagement = $this->makeEngagement($client);
        // A filing inside the case must not show up as a standalone order.
        $this->makeOrder(['engagement' => $engagement]);
        $standalone = $this->makeOrder(['client_id' => $client->id]);

        $this->show($client)
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('admin/clients/Show')
                ->has('engagements', 1)
                ->where('engagements.0.id', $engagement->id)
                ->has('orders', 1)
                ->where('orders.0.id', $standalone->id)
                ->where('stats.engagements', 1)
                ->where('stats.service_orders', 2)
                ->where('stats.open_orders', 2)
            );
    }

    public function test_an_unpriced_standalone_order_has_no_amount_and_is_not_counted_as_outstanding(): void
    {
        $client = $this->makeClient();
        $this->unpaidOrder(['client_id' => $client->id, 'amount' => null]);
        $this->unpaidOrder(['client_id' => $client->id, 'amount' => '7000']);

        $this->show($client)->assertInertia(fn (Assert $page) => $page
            ->has('orders', 2)
            ->where('stats.outstanding', fn ($v) => (float) $v === 7000.0)
        );
    }

    public function test_payments_point_back_at_what_they_paid_for(): void
    {
        $client = $this->makeClient();
        $order = $this->makeOrder(['client_id' => $client->id]);

        Model::unguarded(fn () => Payment::create([
            'client_id' => $client->id,
            'payable_type' => $order::class,
            'payable_id' => $order->id,
            'transaction_ref' => 'TEST-' . $this->next(),
            'amount' => '5000',
            'type' => 'full',
            'provider' => 'paystack',
            'status' => 'success',
        ]));

        $this->show($client)->assertInertia(fn (Assert $page) => $page
            ->has('payments', 1)
            ->where('payments.0.payable_kind', 'service-order')
            ->where('payments.0.payable_id', $order->id)
            ->where('payments.0.payable_reference', $order->reference)
            ->where('counts.payments', 1)
        );
    }

    public function test_only_documents_awaiting_review_count_in_the_stat(): void
    {
        $client = $this->makeClient();
        $order = $this->makeOrder(['client_id' => $client->id]);
        $this->makeDocument($order, ['status' => 'pending']);
        $this->makeDocument($order, ['status' => 'approved']);

        $this->show($client)->assertInertia(fn (Assert $page) => $page
            ->has('documents', 2)
            ->where('stats.documents_pending', 1)
        );
    }

    public function test_the_advisor_picker_carries_verification_status(): void
    {
        $client = $this->makeClient();
        $this->makeAdvisor(['verification_status' => 'pending']);

        $this->show($client)->assertInertia(fn (Assert $page) => $page
            ->has('advisors', 1)
            ->where('advisors.0.verification_status', 'pending')
        );
    }

    public function test_an_advisor_cannot_open_the_admin_client_page(): void
    {
        $advisor = $this->makeAdvisor();

        $this->actingAs($advisor->user)
            ->get(route('admin.clients.show', $this->makeClient()))
            ->assertForbidden();
    }
}
