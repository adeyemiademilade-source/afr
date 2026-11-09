<?php

namespace Tests\Feature\ClientPortal;

use App\Models\Engagement;
use App\Models\Payment;
use App\Models\QuoteInvoice;
use App\Models\QuoteRequest;
use App\Models\ServiceOrder;
use App\Notifications\QuoteInvoiceIssuedNotification;
use Illuminate\Support\Facades\Http;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Feature\AdvisorPortal\AdvisorPortalTestCase;

/**
 * Staff raise an invoice for a quote request; the sender opens the emailed
 * link, signs in as the invoiced email, pays, and is returned to My Orders.
 */
class QuoteInvoiceTest extends AdvisorPortalTestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        Http::fake([
            'api.paystack.co/transaction/initialize' => Http::response([
                'status' => true,
                'data' => ['authorization_url' => 'https://paystack.test/pay', 'access_code' => 'ac_test', 'reference' => 'ref'],
            ]),
            // The first verify is the app re-checking an abandoned earlier
            // attempt on a retry (not paid); after that, Paystack's callback
            // confirms the payment.
            'api.paystack.co/transaction/verify/*' => Http::sequence()
                ->push(['status' => true, 'data' => ['status' => 'abandoned', 'amount' => 750000, 'currency' => 'NGN', 'gateway_response' => 'The transaction was not completed']])
                ->whenEmpty(Http::response([
                    'status' => true,
                    'data' => ['status' => 'success', 'amount' => 750000, 'currency' => 'NGN', 'gateway_response' => 'Successful'],
                ])),
        ]);
    }

    private function quoteRequest(string $email): array
    {
        $service = $this->makeService();
        $service->forceFill(['is_active' => true])->save();

        $request = QuoteRequest::create([
            'name' => 'Ada Obi',
            'email' => $email,
            'services' => [['service_id' => $service->id, 'name' => $service->name, 'price' => null, 'answers' => ['q1' => 'yes']]],
            'status' => QuoteRequest::STATUS_PENDING,
        ]);

        return [$request, $service];
    }

    private function raise(QuoteRequest $request, $service, float $amount = 7500)
    {
        return $this->actingAs($this->makeUser('admin'))
            ->post(route('admin.quote-requests.invoices.store', $request), [
                'lines' => [['service_id' => $service->id, 'amount' => $amount]],
                'notes' => 'Thanks',
            ]);
    }

    public function test_staff_raise_an_invoice_and_the_sender_is_emailed(): void
    {
        [$request, $service] = $this->quoteRequest('ada@example.test');

        $this->raise($request, $service)->assertSessionHasNoErrors();

        $invoice = QuoteInvoice::firstOrFail();
        $this->assertSame('7500.00', (string) $invoice->total);
        $this->assertSame('sent', $invoice->status);
        $this->assertSame('yes', $invoice->lines[0]['answers']['q1']);
        $this->assertSame(QuoteRequest::STATUS_CONTACTED, $request->fresh()->status);
        \Illuminate\Support\Facades\Notification::assertSentOnDemand(QuoteInvoiceIssuedNotification::class);
    }

    public function test_a_second_open_invoice_is_refused(): void
    {
        [$request, $service] = $this->quoteRequest('ada@example.test');

        $this->raise($request, $service);
        $this->raise($request, $service)->assertSessionHasErrors('invoice');

        $this->assertSame(1, QuoteInvoice::count());
    }

    public function test_a_guest_can_read_the_invoice_page(): void
    {
        [$request, $service] = $this->quoteRequest('ada@example.test');
        $this->raise($request, $service);
        auth()->logout();

        $this->get(route('quote-invoices.show', QuoteInvoice::first()->token))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('quote-invoice')
                ->where('viewer.state', 'guest')
                ->where('invoice.total', fn ($t) => (float) $t === 7500.0));
    }

    public function test_another_account_cannot_pay_it(): void
    {
        [$request, $service] = $this->quoteRequest('ada@example.test');
        $this->raise($request, $service);
        $stranger = $this->makeClient();

        $this->actingAs($stranger->user)
            ->post(route('portal.quote-invoices.pay', QuoteInvoice::first()->token))
            ->assertSessionHasErrors('payment');

        $this->assertSame(0, Engagement::count());
    }

    public function test_the_invoiced_client_pays_once_and_returns_to_my_orders(): void
    {
        $client = $this->makeClient();
        [$request, $service] = $this->quoteRequest($client->user->email);
        $this->raise($request, $service);
        $token = QuoteInvoice::first()->token;

        foreach ([1, 2] as $_) {
            $this->actingAs($client->user)
                ->withHeaders(['X-Inertia' => 'true'])
                ->post(route('portal.quote-invoices.pay', $token))
                ->assertStatus(409); // hand-off to Paystack
        }

        // Retrying reuses the same order.
        $this->assertSame(1, Engagement::where('source', 'quote')->count());
        $order = ServiceOrder::firstOrFail();
        $this->assertSame('7500.00', (string) $order->amount);
        $this->assertSame('yes', $order->details['answers']['q1']);

        $payment = Payment::where('status', 'pending')->firstOrFail();
        $this->assertSame('7500.00', (string) $payment->amount);

        // The pay loop above sent X-Inertia; a plain browser redirect back from
        // Paystack doesn't, and a GET with it (but no asset version) answers 409.
        $this->flushHeaders();

        $this->actingAs($client->user)
            ->get(route('portal.payments.paystack.callback', ['reference' => $payment->transaction_ref]))
            ->assertRedirect(route('portal.services.index'));

        $this->assertSame('paid', QuoteInvoice::first()->status);
        $this->assertSame(QuoteRequest::STATUS_CONVERTED, $request->fresh()->status);
        $this->assertTrue((bool) $order->fresh()->paid);
    }

    public function test_a_cancelled_invoice_cannot_be_paid_and_its_unpaid_orders_are_cancelled(): void
    {
        $client = $this->makeClient();
        [$request, $service] = $this->quoteRequest($client->user->email);
        $this->raise($request, $service);
        $invoice = QuoteInvoice::first();

        $this->actingAs($client->user)->withHeaders(['X-Inertia' => 'true'])
            ->post(route('portal.quote-invoices.pay', $invoice->token));

        $this->actingAs($this->makeUser('admin'))
            ->patch(route('admin.quote-invoices.cancel', $invoice))
            ->assertSessionHasNoErrors();

        $this->assertSame('cancelled', $invoice->fresh()->status);
        $this->assertSame('cancelled', ServiceOrder::first()->status);

        $this->actingAs($client->user)
            ->post(route('portal.quote-invoices.pay', $invoice->token))
            ->assertSessionHasErrors('payment');
    }

    public function test_my_orders_lists_open_invoices(): void
    {
        $client = $this->makeClient();
        [$request, $service] = $this->quoteRequest($client->user->email);
        $this->raise($request, $service);

        $this->actingAs($client->user)
            ->get(route('portal.services.index'))
            ->assertInertia(fn (Assert $page) => $page->has('pending_invoices', 1));
    }
}
