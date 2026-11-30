<?php

namespace Tests\Feature\VendorPortal;

use App\Models\Service;
use App\Models\ServiceType;
use App\Models\User;
use App\Models\Vendor;
use App\Support\VendorAgreement;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

/**
 * The vendor onboarding workflow end to end: public registration, review,
 * screening, agreement, service mapping, activation, suspension, and the
 * vendor's accept/decline of an assignment.
 */
class VendorOnboardingTest extends VendorPortalTestCase
{
    private function type(string $name = 'Business Registration'): ServiceType
    {
        return Model::unguarded(fn () => ServiceType::create([
            'name' => $name,
            'slug' => str($name)->slug() . '-' . $this->next(),
            'is_active' => true,
        ]));
    }

    private function pendingVendor(array $attributes = []): Vendor
    {
        return $this->makeVendor(array_merge([
            'verification_status' => 'pending',
            'profile_submitted_at' => now(),
        ], $attributes));
    }

    private function admin(): User
    {
        return $this->makeUser('admin');
    }

    // ── Step 1: registration ────────────────────────────────────────────

    public function test_a_guest_can_register_as_a_vendor(): void
    {
        Storage::fake('local');
        $type = $this->type();

        $this->post('/become-a-vendor', [
            'name' => 'Ade Legal',
            'contact_name' => 'Ade Obi',
            'email' => 'ade@example.test',
            'phone' => '08030000000',
            'registration_number' => 'RC123456',
            'service_type_ids' => [$type->id],
            'service_coverage' => 'Lagos',
            'qualifications' => 'Barrister, 8 years',
            'documents' => [UploadedFile::fake()->create('cac.pdf', 100, 'application/pdf')],
            'password' => 'Str0ng-Passw0rd!',
            'password_confirmation' => 'Str0ng-Passw0rd!',
        ])->assertRedirect();

        $user = User::where('email', 'ade@example.test')->firstOrFail();
        $vendor = $user->vendor;

        $this->assertSame('vendor', $user->role);
        $this->assertSame('pending', $vendor->verification_status);
        $this->assertNotNull($vendor->profile_submitted_at);
        $this->assertCount(1, $vendor->documents);
        // Requested, not approved.
        $this->assertSame(0, $vendor->approvedServiceTypes()->count());
        $this->assertSame(1, $vendor->serviceTypes()->count());
    }

    public function test_registration_needs_expertise_and_a_document(): void
    {
        $this->post('/become-a-vendor', [
            'name' => 'X',
            'contact_name' => 'X',
            'email' => 'x@example.test',
            'phone' => '1',
            'service_coverage' => 'Lagos',
            'qualifications' => 'q',
            'password' => 'Str0ng-Passw0rd!',
            'password_confirmation' => 'Str0ng-Passw0rd!',
        ])->assertSessionHasErrors(['service_type_ids', 'documents']);

        $this->assertDatabaseMissing('users', ['email' => 'x@example.test']);
    }

    // ── Steps 2-4: review, screening, agreement, mapping, activation ────

    public function test_the_full_path_to_active(): void
    {
        $admin = $this->admin();
        $vendor = $this->pendingVendor();
        $type = $this->type();

        $this->actingAs($admin)->patch("/admin/vendors/{$vendor->id}/start-review")->assertRedirect();
        $this->assertSame('under_review', $vendor->fresh()->verification_status);

        // Not yet: screening, agreement and mapping are all outstanding.
        $this->actingAs($admin)->patch("/admin/vendors/{$vendor->id}/activate")->assertStatus(422);

        $this->actingAs($admin)->patch("/admin/vendors/{$vendor->id}/approve-screening")->assertRedirect();
        $this->assertNotNull($vendor->fresh()->screening_passed_at);

        $this->actingAs($admin)->put("/admin/vendors/{$vendor->id}/services", ['service_type_ids' => [$type->id]])->assertRedirect();
        $this->actingAs($admin)->patch("/admin/vendors/{$vendor->id}/activate")->assertStatus(422); // agreement missing

        $this->actingAs($vendor->user)->post('/admin/my-agreement', ['accept' => true])->assertRedirect();
        $this->assertSame(VendorAgreement::version(), $vendor->fresh()->agreement_version);

        $this->actingAs($admin)->patch("/admin/vendors/{$vendor->id}/activate")->assertRedirect();
        $this->assertSame('active', $vendor->fresh()->verification_status);
        $this->assertTrue($vendor->fresh()->isAssignable());
    }

    public function test_the_agreement_stays_closed_until_screening_passes(): void
    {
        $vendor = $this->pendingVendor();

        $this->actingAs($vendor->user)->post('/admin/my-agreement', ['accept' => true])->assertStatus(422);
        $this->assertNull($vendor->fresh()->agreement_accepted_at);
    }

    public function test_an_active_vendor_must_keep_a_service_category(): void
    {
        $vendor = $this->makeVendor();
        $type = $this->type();
        $vendor->serviceTypes()->attach($type->id, ['approved_at' => now()]);

        $this->actingAs($this->admin())
            ->put("/admin/vendors/{$vendor->id}/services", ['service_type_ids' => []])
            ->assertStatus(422);
    }

    public function test_request_changes_voids_screening(): void
    {
        $vendor = $this->pendingVendor(['verification_status' => 'under_review', 'screening_passed_at' => now()]);

        $this->actingAs($this->admin())
            ->patch("/admin/vendors/{$vendor->id}/reject", ['verification_notes' => 'Licence expired'])
            ->assertRedirect();

        $fresh = $vendor->fresh();
        $this->assertSame('rejected', $fresh->verification_status);
        $this->assertNull($fresh->screening_passed_at);
    }

    // ── Suspension ──────────────────────────────────────────────────────

    public function test_a_suspended_vendor_cannot_be_assigned_until_reinstated(): void
    {
        $admin = $this->admin();
        $vendor = $this->makeVendor();
        $order = $this->makeOrder();

        $this->actingAs($admin)->patch("/admin/vendors/{$vendor->id}/suspend", ['suspension_reason' => 'Complaint'])->assertRedirect();
        $this->assertSame('suspended', $vendor->fresh()->verification_status);

        $this->actingAs($admin)->post('/admin/job-assignments', [
            'vendor_id' => $vendor->id,
            'assignable_type' => 'service-order',
            'assignable_id' => $order->id,
        ])->assertStatus(422);

        $this->actingAs($admin)->patch("/admin/vendors/{$vendor->id}/reinstate")->assertRedirect();
        $this->assertTrue($vendor->fresh()->isAssignable());
    }

    public function test_a_suspended_vendor_stays_suspended_after_editing_their_profile(): void
    {
        $vendor = $this->makeVendor(['verification_status' => 'suspended', 'phone' => '1']);

        $this->actingAs($vendor->user)->post('/admin/my-profile', ['name' => $vendor->name, 'phone' => '2'])->assertRedirect();

        $this->assertSame('suspended', $vendor->fresh()->verification_status);
    }

    // ── Step 5: allocation ──────────────────────────────────────────────

    public function test_a_vendor_only_gets_work_in_their_mapped_categories(): void
    {
        $admin = $this->admin();
        $vendor = $this->makeVendor();
        $mapped = $this->type('Branding');
        $vendor->serviceTypes()->attach($mapped->id, ['approved_at' => now()]);

        $order = $this->makeOrder();
        $other = $this->type('Taxation');
        Service::query()->whereKey($order->service_id)->update(['service_type_id' => $other->id]);

        $this->actingAs($admin)->post('/admin/job-assignments', [
            'vendor_id' => $vendor->id,
            'assignable_type' => 'service-order',
            'assignable_id' => $order->id,
        ])->assertStatus(422);

        Service::query()->whereKey($order->service_id)->update(['service_type_id' => $mapped->id]);

        $this->actingAs($admin)->post('/admin/job-assignments', [
            'vendor_id' => $vendor->id,
            'assignable_type' => 'service-order',
            'assignable_id' => $order->id,
            'scope_notes' => 'Register the name',
        ])->assertRedirect();

        $job = $vendor->jobAssignments()->firstOrFail();
        $this->assertSame('pending', $job->acceptance_status);
    }

    public function test_work_is_locked_until_the_vendor_accepts(): void
    {
        $vendor = $this->makeVendor();
        $job = $this->makeJob($vendor, ['status' => 'pending', 'acceptance_status' => 'pending']);

        $this->actingAs($vendor->user)
            ->patch("/admin/my-jobs/{$job->id}/progress", ['status' => 'in_progress'])
            ->assertStatus(422);

        $this->actingAs($vendor->user)
            ->patch("/admin/my-jobs/{$job->id}/respond", ['response' => 'accepted'])
            ->assertRedirect();

        $this->actingAs($vendor->user)
            ->patch("/admin/my-jobs/{$job->id}/progress", ['status' => 'in_progress'])
            ->assertRedirect();

        $this->assertSame('in_progress', $job->fresh()->status);
    }

    public function test_declining_needs_a_reason_and_can_happen_once(): void
    {
        $vendor = $this->makeVendor();
        $job = $this->makeJob($vendor, ['status' => 'pending', 'acceptance_status' => 'pending']);

        $this->actingAs($vendor->user)
            ->patch("/admin/my-jobs/{$job->id}/respond", ['response' => 'declined'])
            ->assertSessionHasErrors('decline_reason');

        $this->actingAs($vendor->user)
            ->patch("/admin/my-jobs/{$job->id}/respond", ['response' => 'declined', 'decline_reason' => 'Fully booked'])
            ->assertRedirect();

        $this->assertSame('declined', $job->fresh()->acceptance_status);

        $this->actingAs($vendor->user)
            ->patch("/admin/my-jobs/{$job->id}/respond", ['response' => 'accepted'])
            ->assertStatus(422);
    }

    public function test_a_vendor_cannot_respond_to_someone_elses_job(): void
    {
        $job = $this->makeJob($this->makeVendor(), ['acceptance_status' => 'pending']);
        $intruder = $this->makeVendor();

        $this->actingAs($intruder->user)
            ->patch("/admin/my-jobs/{$job->id}/respond", ['response' => 'accepted'])
            ->assertForbidden();
    }
}
