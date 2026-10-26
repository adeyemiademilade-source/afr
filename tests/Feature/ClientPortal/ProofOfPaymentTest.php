<?php

namespace Tests\Feature\ClientPortal;

use App\Models\Payment;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\Feature\AdvisorPortal\AdvisorPortalTestCase;

/**
 * A bank transfer can only be submitted with proof of payment (Client\
 * PaymentController::store()), and that proof is only viewable by the
 * client who uploaded it and by staff with the payments module.
 */
class ProofOfPaymentTest extends AdvisorPortalTestCase
{
    public function test_a_transfer_cannot_be_submitted_without_proof(): void
    {
        Storage::fake('local');

        $client = $this->makeClient();
        $order = $this->unpaidOrder(['client_id' => $client->id]);

        $this->actingAs($client->user)
            ->post($this->url($order), ['transaction_ref' => 'REF123'])
            ->assertSessionHasErrors('proof');

        $this->assertSame(0, Payment::count());
    }

    public function test_proof_is_stored_privately_with_the_pending_payment(): void
    {
        Storage::fake('local');

        $client = $this->makeClient();
        $order = $this->unpaidOrder(['client_id' => $client->id]);

        $this->actingAs($client->user)
            ->post($this->url($order), ['transaction_ref' => 'REF123', 'proof' => $this->receipt()])
            ->assertSessionHasNoErrors();

        $payment = Payment::firstOrFail();

        $this->assertSame('pending', $payment->status);
        $this->assertSame('bank_transfer', $payment->provider);
        $this->assertSame('REF123', $payment->meta['submitted_transaction_ref']);
        $this->assertSame('receipt.pdf', $payment->meta['proof']['original_filename']);
        Storage::disk('local')->assertExists($payment->meta['proof']['path']);
    }

    public function test_proof_must_be_a_pdf_or_image(): void
    {
        Storage::fake('local');

        $client = $this->makeClient();
        $order = $this->unpaidOrder(['client_id' => $client->id]);

        foreach ([
            UploadedFile::fake()->create('proof.exe', 10, 'application/octet-stream'),
            UploadedFile::fake()->create('proof.html', 10, 'text/html'),
            UploadedFile::fake()->create('huge.pdf', 10241, 'application/pdf'), // just over 10 MB
        ] as $bad) {
            $this->actingAs($client->user)
                ->post($this->url($order), ['transaction_ref' => 'REF123', 'proof' => $bad])
                ->assertSessionHasErrors('proof');
        }

        $this->assertSame(0, Payment::count());
    }

    public function test_the_owner_can_open_their_proof_but_another_client_cannot(): void
    {
        Storage::fake('local');

        $client = $this->makeClient();
        $order = $this->unpaidOrder(['client_id' => $client->id]);

        $this->actingAs($client->user)
            ->post($this->url($order), ['transaction_ref' => 'REF123', 'proof' => $this->receipt()]);

        $payment = Payment::firstOrFail();

        $this->actingAs($client->user)
            ->get(route('portal.payments.proof', $payment))
            ->assertOk()
            ->assertHeader('X-Content-Type-Options', 'nosniff');

        $this->actingAs($this->makeClient()->user)
            ->get(route('portal.payments.proof', $payment))
            ->assertForbidden();
    }

    public function test_a_payment_with_no_proof_has_nothing_to_open(): void
    {
        $client = $this->makeClient();
        $order = $this->unpaidOrder(['client_id' => $client->id]);

        // A transfer submitted before proof became mandatory.
        $payment = \Illuminate\Database\Eloquent\Model::unguarded(fn () => Payment::create([
            'client_id' => $client->id,
            'payable_type' => $order::class,
            'payable_id' => $order->id,
            'amount' => 5000,
            'type' => 'full',
            'provider' => 'bank_transfer',
            'status' => 'pending',
            'meta' => ['submitted_transaction_ref' => 'OLD'],
            'transaction_ref' => 'MANUAL_OLD',
        ]));

        $this->actingAs($client->user)
            ->get(route('portal.payments.proof', $payment))
            ->assertNotFound();
    }

    public function test_staff_with_the_payments_module_can_open_the_proof(): void
    {
        Storage::fake('local');

        $client = $this->makeClient();
        $order = $this->unpaidOrder(['client_id' => $client->id]);

        $this->actingAs($client->user)
            ->post($this->url($order), ['transaction_ref' => 'REF123', 'proof' => $this->receipt()]);

        $this->actingAs($this->makeUser('admin'))
            ->get(route('admin.payments.proof', Payment::firstOrFail()))
            ->assertOk();
    }

    private function url($order): string
    {
        return route('portal.payments.store', ['service-order', $order->id]);
    }

    private function receipt(): UploadedFile
    {
        return UploadedFile::fake()->create('receipt.pdf', 120, 'application/pdf');
    }
}
