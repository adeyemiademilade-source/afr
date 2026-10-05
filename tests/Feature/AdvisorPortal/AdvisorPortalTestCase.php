<?php

namespace Tests\Feature\AdvisorPortal;

use App\Models\Advisor;
use App\Models\CallBooking;
use App\Models\Client;
use App\Models\Document;
use App\Models\Engagement;
use App\Models\Package;
use App\Models\Service;
use App\Models\ServiceOrder;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

/**
 * Shared world-building for the advisor-portal feature tests.
 *
 * The repo's model factories (other than User) are empty stubs, so records are
 * built here with the minimum columns each table needs. Everything is created
 * through Eloquent (not raw inserts) so HasReference and the model observers
 * behave exactly as in the app — Notification::fake() must therefore be
 * called BEFORE building records in a test that asserts on notifications.
 */
abstract class AdvisorPortalTestCase extends TestCase
{
    use RefreshDatabase;

    private int $seq = 0;

    protected function setUp(): void
    {
        parent::setUp();

        // The Inertia root view uses @vite; there is no built manifest under test.
        $this->withoutVite();

        // Nothing here should ever send real mail/SMS. Reviewing a document,
        // moving a filing, etc. all notify someone through the observers, so
        // every test runs against the fake; notification tests simply assert
        // on it (and call Notification::fake() again after building their
        // records when they only care about what happens next).
        Notification::fake();
    }

    protected function next(): int
    {
        return ++$this->seq;
    }

    /** An advisor (role `agent`) with a linked Advisor profile. Verified by default. */
    protected function makeAdvisor(array $advisor = [], array $user = []): Advisor
    {
        $n = $this->next();

        $account = User::factory()->create(array_merge([
            'name' => "Advisor {$n}",
            'email' => "advisor{$n}@example.test",
            'role' => 'agent',
        ], $user));

        return Model::unguarded(fn () => Advisor::create(array_merge([
            'user_id' => $account->id,
            'title' => 'Corporate Advisor',
            'status' => 'active',
            'max_cases' => 20,
            'verification_status' => 'verified',
        ], $advisor)));
    }

    protected function makeUser(string $role): User
    {
        $n = $this->next();

        return User::factory()->create([
            'name' => ucfirst($role) . " {$n}",
            'email' => "{$role}{$n}@example.test",
            'role' => $role,
        ]);
    }

    /** A client with a login account (needed wherever the client gets notified). */
    protected function makeClient(array $client = []): Client
    {
        $n = $this->next();
        $account = $this->makeUser('client');

        return Model::unguarded(fn () => Client::create(array_merge([
            'user_id' => $account->id,
            'name' => "Client {$n}",
            'email' => "client-record{$n}@example.test",
        ], $client)));
    }

    protected function makeService(string $name = 'Test Filing', string $price = '5000'): Service
    {
        $n = $this->next();

        // Service has no HasReference trait, so the NOT NULL reference is ours to set.
        return Model::unguarded(fn () => Service::create([
            'reference' => sprintf('SVC-T%03d', $n),
            'name' => "{$name} {$n}",
            'slug' => 'test-service-' . $n,
            'price' => $price,
        ]));
    }

    protected function makePackage(): Package
    {
        $n = $this->next();

        return Model::unguarded(fn () => Package::create([
            'service_type' => 'business_name',
            'name' => "Test Package {$n}",
            'slug' => 'test-package-' . $n,
            'price' => '20000',
        ]));
    }

    protected function makeEngagement(?Client $client = null, ?Advisor $advisor = null): Engagement
    {
        $client ??= $this->makeClient();

        return Model::unguarded(fn () => Engagement::create([
            'client_id' => $client->id,
            'advisor_id' => $advisor?->id,
            'package_id' => $this->makePackage()->id,
        ]));
    }

    /**
     * A filing. Pass `engagement` to put it inside a case (its client is
     * then the case's client); omit it for a standalone order. Defaults to
     * paid + in progress, i.e. work an advisor can legitimately act on.
     */
    protected function makeOrder(array $attributes = []): ServiceOrder
    {
        $engagement = $attributes['engagement'] ?? null;
        unset($attributes['engagement']);

        $clientId = $attributes['client_id'] ?? $engagement?->client_id ?? $this->makeClient()->id;

        return Model::unguarded(fn () => ServiceOrder::create(array_merge([
            'client_id' => $clientId,
            'engagement_id' => $engagement?->id,
            'service_id' => $this->makeService()->id,
            'status' => 'in_progress',
            'amount' => '5000',
            'paid' => true,
        ], $attributes)));
    }

    protected function unpaidOrder(array $attributes = []): ServiceOrder
    {
        return $this->makeOrder(array_merge(['status' => 'pending_payment', 'paid' => false], $attributes));
    }

    /** A client-uploaded document attached to an Engagement or ServiceOrder. */
    protected function makeDocument(Model $documentable, array $attributes = []): Document
    {
        return Model::unguarded(fn () => Document::create(array_merge([
            'client_id' => $documentable->client_id,
            'documentable_type' => $documentable::class,
            'documentable_id' => $documentable->id,
            'type' => 'national_id',
            'file_path' => 'documents/test/' . $this->next() . '.pdf',
            'original_filename' => 'id.pdf',
            'mime_type' => 'application/pdf',
            'size_bytes' => 1024,
            'status' => 'pending',
        ], $attributes)));
    }

    protected function makeCall(?Advisor $advisor = null, array $attributes = []): CallBooking
    {
        $n = $this->next();

        return Model::unguarded(fn () => CallBooking::create(array_merge([
            'name' => "Caller {$n}",
            'email' => "caller{$n}@example.test",
            'status' => CallBooking::STATUS_ASSIGNED,
            'advisor_id' => $advisor?->id,
            'scheduled_at' => now()->addDay(),
        ], $attributes)));
    }

    /** Fresh copy of a model's attribute straight from the database. */
    protected function fresh(Model $model, string $attribute): mixed
    {
        return $model->newQuery()->whereKey($model->getKey())->value($attribute);
    }
}
