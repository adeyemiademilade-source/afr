<?php

namespace Tests\Feature\VendorPortal;

use App\Models\Service;
use App\Models\ServiceType;
use App\Models\User;
use App\Models\Vendor;
use App\Notifications\JobAssignmentTermsUpdatedNotification;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Notification;

/**
 * The assign pickers only offer vendors who can actually take the job, and
 * admin can edit the scope and due date after assigning.
 */
class VendorAssignmentTermsTest extends VendorPortalTestCase
{
    private function type(string $name): ServiceType
    {
        return Model::unguarded(fn () => ServiceType::create([
            'name' => $name,
            'slug' => str($name)->slug() . '-' . $this->next(),
            'is_active' => true,
        ]));
    }

    private function admin(): User
    {
        return $this->makeUser('admin');
    }

    // ── Pickers ─────────────────────────────────────────────────────────

    public function test_pickers_only_list_vendors_who_can_be_assigned(): void
    {
        $ready = $this->makeVendor(['name' => 'Ready Co']);
        $this->makeVendor(['name' => 'Pending Co', 'verification_status' => 'pending']);
        $this->makeVendor(['name' => 'Suspended Co', 'verification_status' => 'suspended']);
        $this->makeVendor(['name' => 'Switched Off Co', 'is_active' => false]);

        $options = Vendor::assignmentOptions();

        $this->assertSame([$ready->id], $options->pluck('id')->all());
    }

    public function test_picker_drops_vendors_mapped_only_to_other_categories(): void
    {
        $branding = $this->type('Branding');
        $tax = $this->type('Taxation');

        $brandingOnly = $this->makeVendor(['name' => 'Branding Only']);
        $brandingOnly->serviceTypes()->attach($branding->id, ['approved_at' => now()]);

        $unmapped = $this->makeVendor(['name' => 'Unmapped']);

        $both = $this->makeVendor(['name' => 'Both']);
        $both->serviceTypes()->attach([$branding->id => ['approved_at' => now()], $tax->id => ['approved_at' => now()]]);

        $forTax = Vendor::assignmentOptions($tax->id)->pluck('id')->all();

        $this->assertEqualsCanonicalizing([$unmapped->id, $both->id], $forTax);
    }

    public function test_a_requested_but_unapproved_category_does_not_count_as_a_mapping(): void
    {
        $tax = $this->type('Taxation');
        $branding = $this->type('Branding');

        // Asked for Branding at registration, not approved: still unrestricted.
        $vendor = $this->makeVendor();
        $vendor->serviceTypes()->attach($branding->id, ['approved_at' => null]);

        $this->assertContains($vendor->id, Vendor::assignmentOptions($tax->id)->pluck('id')->all());
    }

    public function test_picker_reports_each_vendors_approved_categories(): void
    {
        $branding = $this->type('Branding');
        $vendor = $this->makeVendor();
        $vendor->serviceTypes()->attach($branding->id, ['approved_at' => now()]);

        $row = Vendor::assignmentOptions(null, true)->firstWhere('id', $vendor->id);

        $this->assertSame([$branding->id], $row['service_type_ids']);
    }

    // ── Editing scope and due date ──────────────────────────────────────

    public function test_admin_can_edit_scope_and_due_date_and_the_vendor_is_told(): void
    {
        Notification::fake();
        $vendor = $this->makeVendor();
        $job = $this->makeJob($vendor, ['acceptance_status' => 'accepted', 'scope_notes' => 'Old scope']);
        $due = now()->addDays(10)->toDateString();

        $this->actingAs($this->admin())
            ->patch("/admin/job-assignments/{$job->id}", ['due_at' => $due, 'scope_notes' => 'New scope'])
            ->assertRedirect();

        $job->refresh();
        $this->assertSame($due, $job->due_at->toDateString());
        $this->assertSame('New scope', $job->scope_notes);
        // Acceptance is left alone.
        $this->assertSame('accepted', $job->acceptance_status);

        Notification::assertSentTo($vendor->user, JobAssignmentTermsUpdatedNotification::class);
    }

    public function test_no_notification_when_nothing_changed(): void
    {
        $vendor = $this->makeVendor();
        $job = $this->makeJob($vendor, ['scope_notes' => 'Same']);
        Notification::fake();

        $this->actingAs($this->admin())
            ->patch("/admin/job-assignments/{$job->id}", ['scope_notes' => 'Same'])
            ->assertRedirect();

        Notification::assertNotSentTo($vendor->user, JobAssignmentTermsUpdatedNotification::class);
    }

    public function test_clearing_the_fields_stores_null(): void
    {
        $job = $this->makeJob($this->makeVendor(), ['scope_notes' => 'Something', 'due_at' => now()->addDays(3)]);

        $this->actingAs($this->admin())
            ->patch("/admin/job-assignments/{$job->id}", ['due_at' => '', 'scope_notes' => ''])
            ->assertRedirect();

        $this->assertNull($job->fresh()->due_at);
        $this->assertNull($job->fresh()->scope_notes);
    }

    public function test_a_new_due_date_cannot_be_in_the_past_but_an_existing_one_can_stay(): void
    {
        $past = now()->subDays(5)->toDateString();
        $job = $this->makeJob($this->makeVendor(), ['due_at' => $past]);
        $admin = $this->admin();

        // Re-submitting the date already on file (job running late) is fine.
        $this->actingAs($admin)
            ->patch("/admin/job-assignments/{$job->id}", ['due_at' => $past, 'scope_notes' => 'Tweaked'])
            ->assertSessionHasNoErrors();

        // Moving it to another past date is not.
        $this->actingAs($admin)
            ->patch("/admin/job-assignments/{$job->id}", ['due_at' => now()->subDays(2)->toDateString()])
            ->assertSessionHasErrors('due_at');

        $this->assertSame($past, $job->fresh()->due_at->toDateString());
    }

    public function test_completed_and_declined_jobs_cannot_be_edited(): void
    {
        $admin = $this->admin();
        $completed = $this->makeJob($this->makeVendor(), ['status' => 'completed']);
        $declined = $this->makeJob($this->makeVendor(), ['status' => 'pending', 'acceptance_status' => 'declined']);

        $this->actingAs($admin)->patch("/admin/job-assignments/{$completed->id}", ['scope_notes' => 'x'])->assertStatus(422);
        $this->actingAs($admin)->patch("/admin/job-assignments/{$declined->id}", ['scope_notes' => 'x'])->assertStatus(422);
    }

    public function test_a_vendor_cannot_edit_the_terms_of_their_own_job(): void
    {
        $vendor = $this->makeVendor();
        $job = $this->makeJob($vendor, ['scope_notes' => 'Original']);

        $this->actingAs($vendor->user)
            ->patch("/admin/job-assignments/{$job->id}", ['scope_notes' => 'Changed by vendor'])
            ->assertForbidden();

        $this->assertSame('Original', $job->fresh()->scope_notes);
    }

    // ── Assign endpoint still agrees with the picker ────────────────────

    public function test_assign_endpoint_rejects_a_vendor_the_picker_would_hide(): void
    {
        $branding = $this->type('Branding');
        $tax = $this->type('Taxation');
        $vendor = $this->makeVendor();
        $vendor->serviceTypes()->attach($branding->id, ['approved_at' => now()]);

        $order = $this->makeOrder();
        Service::query()->whereKey($order->service_id)->update(['service_type_id' => $tax->id]);

        $this->assertNotContains($vendor->id, Vendor::assignmentOptions($tax->id)->pluck('id')->all());

        $this->actingAs($this->admin())->post('/admin/job-assignments', [
            'vendor_id' => $vendor->id,
            'assignable_type' => 'service-order',
            'assignable_id' => $order->id,
        ])->assertStatus(422);
    }
}
