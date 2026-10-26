<?php

namespace Tests\Feature\ClientPortal;

use App\Models\Document;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\Feature\AdvisorPortal\AdvisorPortalTestCase;

/**
 * The post-payment intake page (Client\CartController::intake()/storeIntake()):
 * only reachable for a paid order the client owns, and re-submitting it must
 * not pile up duplicate documents for the advisor.
 */
class CartIntakeTest extends AdvisorPortalTestCase
{
    public function test_intake_page_redirects_while_the_order_is_unpaid(): void
    {
        $client = $this->makeClient();
        $engagement = $this->makeEngagement($client);
        $this->unpaidOrder(['engagement' => $engagement]);

        $this->actingAs($client->user)
            ->get(route('portal.cart.intake', $engagement))
            ->assertRedirect(route('portal.services.index'))
            ->assertSessionHas('error');
    }

    public function test_intake_cannot_be_submitted_while_the_order_is_unpaid(): void
    {
        Storage::fake('local');

        $client = $this->makeClient();
        $engagement = $this->makeEngagement($client);
        $order = $this->unpaidOrder(['engagement' => $engagement]);

        $this->actingAs($client->user)
            ->post(route('portal.cart.intake.store', $engagement), [
                'orders' => [[
                    'service_order_id' => $order->id,
                    'answers' => ['note' => 'sneaking in early'],
                    'documents' => [['type' => 'national_id', 'file' => $this->pdf()]],
                ]],
            ])
            ->assertRedirect(route('portal.services.index'));

        $this->assertSame(0, Document::count());
        $this->assertNull($order->fresh()->details['answers'] ?? null);
    }

    public function test_intake_page_loads_for_a_paid_order(): void
    {
        $client = $this->makeClient();
        $engagement = $this->makeEngagement($client);
        $this->makeOrder(['engagement' => $engagement]);

        $this->actingAs($client->user)
            ->get(route('portal.cart.intake', $engagement))
            ->assertOk();
    }

    public function test_another_clients_intake_is_forbidden(): void
    {
        $owner = $this->makeClient();
        $engagement = $this->makeEngagement($owner);
        $this->makeOrder(['engagement' => $engagement]);

        $this->actingAs($this->makeClient()->user)
            ->get(route('portal.cart.intake', $engagement))
            ->assertForbidden();
    }

    public function test_submitting_the_same_file_twice_stores_one_document(): void
    {
        Storage::fake('local');

        $client = $this->makeClient();
        $engagement = $this->makeEngagement($client);
        $order = $this->makeOrder(['engagement' => $engagement]);

        foreach ([1, 2] as $_) {
            $this->actingAs($client->user)
                ->post(route('portal.cart.intake.store', $engagement), $this->payload($order))
                ->assertSessionHasNoErrors();
        }

        $this->assertSame(1, Document::where('documentable_id', $order->id)->count());
        $this->assertCount(1, Storage::disk('local')->allFiles());
    }

    public function test_a_different_file_in_the_same_slot_is_still_added(): void
    {
        Storage::fake('local');

        $client = $this->makeClient();
        $engagement = $this->makeEngagement($client);
        $order = $this->makeOrder(['engagement' => $engagement]);

        $this->actingAs($client->user)->post(route('portal.cart.intake.store', $engagement), $this->payload($order, 'id.pdf', 100));
        $this->actingAs($client->user)->post(route('portal.cart.intake.store', $engagement), $this->payload($order, 'id-back.pdf', 120));

        $this->assertSame(2, Document::where('documentable_id', $order->id)->count());
    }

    public function test_a_rejected_file_can_be_sent_again(): void
    {
        Storage::fake('local');

        $client = $this->makeClient();
        $engagement = $this->makeEngagement($client);
        $order = $this->makeOrder(['engagement' => $engagement]);

        $this->actingAs($client->user)->post(route('portal.cart.intake.store', $engagement), $this->payload($order));
        Document::where('documentable_id', $order->id)->update(['status' => 'rejected']);
        $this->actingAs($client->user)->post(route('portal.cart.intake.store', $engagement), $this->payload($order));

        $this->assertSame(2, Document::where('documentable_id', $order->id)->count());
    }

    public function test_a_completed_order_is_left_untouched(): void
    {
        Storage::fake('local');

        $client = $this->makeClient();
        $engagement = $this->makeEngagement($client);
        $done = $this->makeOrder(['engagement' => $engagement, 'status' => 'completed']);
        $this->makeOrder(['engagement' => $engagement]);

        $this->actingAs($client->user)
            ->post(route('portal.cart.intake.store', $engagement), $this->payload($done));

        $this->assertSame(0, Document::where('documentable_id', $done->id)->count());
    }

    private function pdf(string $name = 'id.pdf', int $kb = 100): UploadedFile
    {
        return UploadedFile::fake()->create($name, $kb, 'application/pdf');
    }

    private function payload($order, string $name = 'id.pdf', int $kb = 100): array
    {
        return [
            'orders' => [[
                'service_order_id' => $order->id,
                'documents' => [['type' => 'national_id', 'file' => $this->pdf($name, $kb)]],
            ]],
        ];
    }
}
