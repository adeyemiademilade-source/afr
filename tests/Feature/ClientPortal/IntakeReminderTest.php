<?php

namespace Tests\Feature\ClientPortal;

use App\Models\Engagement;
use App\Models\Payment;
use App\Notifications\PaymentConfirmedNotification;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Feature\AdvisorPortal\AdvisorPortalTestCase;

/**
 * A client who paid by bank transfer is confirmed by staff later, so the
 * Paystack redirect never sends them to the intake page. My Orders and the
 * payment-confirmed email must lead them back to it until it's done.
 */
class IntakeReminderTest extends AdvisorPortalTestCase
{
    public function test_my_orders_links_a_paid_cart_order_to_its_intake(): void
    {
        $client = $this->makeClient();
        $engagement = $this->cartEngagement($client);
        $this->makeOrder(['engagement' => $engagement]);

        $this->actingAs($client->user)
            ->get(route('portal.services.index'))
            ->assertInertia(fn (Assert $page) => $page
                ->where('orders.data.0.intake_url', route('portal.cart.intake', $engagement)));
    }

    public function test_an_unpaid_cart_order_has_no_intake_link(): void
    {
        $client = $this->makeClient();
        $engagement = $this->cartEngagement($client);
        $this->unpaidOrder(['engagement' => $engagement]);

        $this->actingAs($client->user)
            ->get(route('portal.services.index'))
            ->assertInertia(fn (Assert $page) => $page->where('orders.data.0.intake_url', null));
    }

    public function test_the_link_goes_away_once_intake_is_submitted(): void
    {
        Storage::fake('local');

        $client = $this->makeClient();
        $engagement = $this->cartEngagement($client);
        $order = $this->makeOrder(['engagement' => $engagement]);

        $this->actingAs($client->user)
            ->post(route('portal.cart.intake.store', $engagement), [
                'orders' => [['service_order_id' => $order->id]],
            ])
            ->assertSessionHasNoErrors();

        $this->assertNotEmpty($order->fresh()->details['intake_submitted_at'] ?? null);

        $this->actingAs($client->user)
            ->get(route('portal.services.index'))
            ->assertInertia(fn (Assert $page) => $page->where('orders.data.0.intake_url', null));
    }

    public function test_an_uploaded_document_also_counts_as_intake_done(): void
    {
        $engagement = $this->cartEngagement($this->makeClient());
        $order = $this->makeOrder(['engagement' => $engagement]);
        $this->makeDocument($order);

        $this->assertFalse($engagement->fresh()->needsIntake());
    }

    public function test_the_confirmation_email_points_to_intake_while_it_is_outstanding(): void
    {
        $client = $this->makeClient();
        $engagement = $this->cartEngagement($client);
        $this->makeOrder(['engagement' => $engagement]);
        $payment = $this->paymentFor($engagement);

        $mail = (new PaymentConfirmedNotification($payment))->toMail($client->user);

        $this->assertSame('Complete your details', $mail->actionText);
        $this->assertSame(route('portal.cart.intake', $engagement), $mail->actionUrl);
    }

    public function test_the_confirmation_email_links_a_real_receipt_page_otherwise(): void
    {
        $client = $this->makeClient();
        $engagement = $this->cartEngagement($client);
        $order = $this->makeOrder(['engagement' => $engagement]);
        $this->makeDocument($order); // intake already done
        $payment = $this->paymentFor($engagement);

        $mail = (new PaymentConfirmedNotification($payment))->toMail($client->user);

        $this->assertSame('View receipt', $mail->actionText);
        $this->assertSame(route('portal.payments.invoice.preview', $payment), $mail->actionUrl);
    }

    private function cartEngagement($client): Engagement
    {
        return Model::unguarded(fn () => Engagement::create([
            'client_id' => $client->id,
            'source' => 'cart',
        ]));
    }

    private function paymentFor(Engagement $engagement): Payment
    {
        return Model::unguarded(fn () => Payment::create([
            'client_id' => $engagement->client_id,
            'payable_type' => Engagement::class,
            'payable_id' => $engagement->id,
            'amount' => 5000,
            'type' => 'full',
            'provider' => 'bank_transfer',
            'status' => 'success',
            'transaction_ref' => 'BANK_TEST_' . $this->next(),
        ]));
    }
}
