<?php

namespace Tests\Feature\VendorPortal;

use App\Models\Client;
use App\Models\Engagement;
use App\Models\JobAssignment;
use App\Models\Package;
use App\Models\Service;
use App\Models\ServiceOrder;
use App\Models\User;
use App\Models\Vendor;
use App\Models\VendorPayment;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

/**
 * Shared world-building for the vendor-portal feature tests — the vendor
 * twin of Tests\Feature\AdvisorPortal\AdvisorPortalTestCase. Records are
 * built through Eloquent with the minimum columns each table needs.
 */
abstract class VendorPortalTestCase extends TestCase
{
    use RefreshDatabase;

    private int $seq = 0;

    protected function setUp(): void
    {
        parent::setUp();

        $this->withoutVite();
        Notification::fake();
    }

    protected function next(): int
    {
        return ++$this->seq;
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

    /** A vendor (role `vendor`) with a linked Vendor record. Active (assignable) by default. */
    protected function makeVendor(array $vendor = []): Vendor
    {
        $n = $this->next();
        $account = $this->makeUser('vendor');

        return Model::unguarded(fn () => Vendor::create(array_merge([
            'user_id' => $account->id,
            'name' => "Vendor Co {$n}",
            'verification_status' => 'active',
            'is_active' => true,
        ], $vendor)));
    }

    protected function makeClient(): Client
    {
        $n = $this->next();

        return Model::unguarded(fn () => Client::create([
            'user_id' => $this->makeUser('client')->id,
            'name' => "Client {$n}",
            'email' => "client-record{$n}@example.test",
        ]));
    }

    protected function makeOrder(array $attributes = []): ServiceOrder
    {
        $n = $this->next();

        $service = Model::unguarded(fn () => Service::create([
            'reference' => sprintf('SVC-T%03d', $n),
            'name' => "Test Filing {$n}",
            'slug' => 'test-service-' . $n,
            'price' => '5000',
        ]));

        return Model::unguarded(fn () => ServiceOrder::create(array_merge([
            'client_id' => $this->makeClient()->id,
            'service_id' => $service->id,
            'status' => 'in_progress',
            'amount' => '5000',
            'paid' => true,
        ], $attributes)));
    }

    protected function makeEngagement(): Engagement
    {
        $n = $this->next();

        $package = Model::unguarded(fn () => Package::create([
            'service_type' => 'business_name',
            'name' => "Test Package {$n}",
            'slug' => 'test-package-' . $n,
            'price' => '20000',
        ]));

        return Model::unguarded(fn () => Engagement::create([
            'client_id' => $this->makeClient()->id,
            'package_id' => $package->id,
        ]));
    }

    /** A job assigned to $vendor. Defaults to a service order, in progress, no invoice yet. */
    protected function makeJob(Vendor $vendor, array $attributes = [], ?Model $target = null): JobAssignment
    {
        $target ??= $this->makeOrder();

        return Model::unguarded(fn () => JobAssignment::create(array_merge([
            'vendor_id' => $vendor->id,
            'assignable_type' => $target::class,
            'assignable_id' => $target->id,
            'assigned_by' => $this->makeUser('admin')->id,
            'status' => 'in_progress',
        ], $attributes)));
    }

    /** A job with an approved invoice, ready to be paid. */
    protected function approvedJob(Vendor $vendor, string $amount = '100000', array $attributes = []): JobAssignment
    {
        return $this->makeJob($vendor, array_merge([
            'quote_status' => 'approved',
            'quoted_amount' => $amount,
            'quote_lines' => [['description' => 'Work', 'price' => (float) $amount]],
            'quoted_at' => now(),
        ], $attributes));
    }

    protected function makePayment(JobAssignment $job, string $amount = '40000', array $attributes = []): VendorPayment
    {
        return Model::unguarded(fn () => VendorPayment::create(array_merge([
            'job_assignment_id' => $job->id,
            'vendor_id' => $job->vendor_id,
            'amount' => $amount,
            'method' => 'bank_transfer',
            'paid_at' => now(),
        ], $attributes)));
    }
}
