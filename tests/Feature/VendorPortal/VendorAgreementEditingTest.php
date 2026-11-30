<?php

namespace Tests\Feature\VendorPortal;

use App\Models\VendorAgreementVersion;
use App\Support\VendorAgreement;
use Inertia\Testing\AssertableInertia as Assert;

/**
 * Admin > Vendors > Partnership agreement: the wording is stored in the
 * database, edited by an admin, and either fixed in place or published as a
 * new version that vendors must accept again.
 */
class VendorAgreementEditingTest extends VendorPortalTestCase
{
    private function clauses(string $firstBody = 'Updated wording.'): array
    {
        return [
            ['title' => 'Service standards', 'body' => $firstBody],
            ['title' => 'Payment', 'body' => 'Paid within 14 days.'],
        ];
    }

    public function test_the_shipped_wording_is_seeded_as_the_current_version(): void
    {
        $this->assertSame('2026-11-v1', VendorAgreement::version());
        $this->assertSame('Service standards', VendorAgreement::clauses()[0]['title']);
        $this->assertCount(4, VendorAgreement::clauses());
    }

    public function test_an_admin_sees_the_editor(): void
    {
        $this->actingAs($this->makeUser('admin'))
            ->get(route('admin.vendor-agreement.edit'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('admin/vendors/Agreement')
                ->where('current.version', '2026-11-v1')
                ->has('history', 1));
    }

    public function test_only_an_admin_can_open_or_save_it(): void
    {
        foreach (['staff', 'vendor', 'client'] as $role) {
            $user = $this->makeUser($role);

            $this->actingAs($user)->get(route('admin.vendor-agreement.edit'))->assertForbidden();
            $this->actingAs($user)->put(route('admin.vendor-agreement.update'), [
                'clauses' => $this->clauses(), 'change_type' => 'minor',
            ])->assertForbidden();
        }

        $this->assertSame(1, VendorAgreementVersion::count());
    }

    public function test_a_small_fix_changes_the_text_but_keeps_the_version_and_acceptances(): void
    {
        $vendor = $this->makeVendor(['agreement_version' => '2026-11-v1', 'agreement_accepted_at' => now()]);

        $this->actingAs($this->makeUser('admin'))
            ->put(route('admin.vendor-agreement.update'), ['clauses' => $this->clauses(), 'change_type' => 'minor'])
            ->assertSessionHasNoErrors();

        $this->assertSame(1, VendorAgreementVersion::count());
        $this->assertSame('Updated wording.', VendorAgreement::clauses()[0]['body']);
        $this->assertSame('2026-11-v1', VendorAgreement::version());
        $this->assertFalse($vendor->fresh()->agreementIsOutdated());
    }

    public function test_a_new_version_makes_vendors_who_accepted_before_accept_again(): void
    {
        $vendor = $this->makeVendor(['agreement_version' => '2026-11-v1', 'agreement_accepted_at' => now()]);
        $admin = $this->makeUser('admin');

        $this->actingAs($admin)
            ->put(route('admin.vendor-agreement.update'), [
                'clauses' => $this->clauses(),
                'change_type' => 'new',
                'change_note' => 'Payment terms added',
            ])
            ->assertSessionHasNoErrors();

        $new = VendorAgreementVersion::latest('id')->first();

        $this->assertSame(2, VendorAgreementVersion::count());
        $this->assertNotSame('2026-11-v1', $new->version);
        $this->assertSame($new->version, VendorAgreement::version());
        $this->assertSame($admin->id, $new->created_by);
        $this->assertSame('Payment terms added', $new->change_note);
        $this->assertTrue($vendor->fresh()->agreementIsOutdated());

        // The wording the vendor accepted is still on record, untouched.
        $this->assertCount(4, VendorAgreementVersion::where('version', '2026-11-v1')->first()->clauses);
    }

    public function test_a_new_version_needs_a_note_saying_what_changed(): void
    {
        $this->actingAs($this->makeUser('admin'))
            ->put(route('admin.vendor-agreement.update'), ['clauses' => $this->clauses(), 'change_type' => 'new'])
            ->assertSessionHasErrors('change_note');

        $this->assertSame(1, VendorAgreementVersion::count());
    }

    public function test_saving_without_changes_is_refused(): void
    {
        $this->actingAs($this->makeUser('admin'))
            ->put(route('admin.vendor-agreement.update'), [
                'clauses' => VendorAgreement::clauses(), 'change_type' => 'new', 'change_note' => 'Nothing',
            ])
            ->assertSessionHasErrors('clauses');

        $this->assertSame(1, VendorAgreementVersion::count());
    }

    public function test_every_clause_needs_a_title_and_text(): void
    {
        $this->actingAs($this->makeUser('admin'))
            ->put(route('admin.vendor-agreement.update'), [
                'clauses' => [['title' => '', 'body' => ''], ['title' => 'Ok', 'body' => 'Fine']],
                'change_type' => 'minor',
            ])
            ->assertSessionHasErrors(['clauses.0.title', 'clauses.0.body']);
    }

    public function test_the_vendor_reads_the_edited_text_and_accepting_records_the_new_version(): void
    {
        $vendor = $this->makeVendor(['verification_status' => 'under_review', 'screening_passed_at' => now()]);

        $this->actingAs($this->makeUser('admin'))->put(route('admin.vendor-agreement.update'), [
            'clauses' => $this->clauses('Brand new wording.'), 'change_type' => 'new', 'change_note' => 'Rewritten',
        ]);

        $version = VendorAgreement::version();

        $this->actingAs($vendor->user)
            ->get(route('admin.vendor.agreement.show'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('agreement.version', $version)
                ->where('agreement.clauses.0.body', 'Brand new wording.'));

        $this->actingAs($vendor->user)
            ->post(route('admin.vendor.agreement.accept'), ['accept' => true])
            ->assertSessionHasNoErrors();

        $this->assertSame($version, $vendor->fresh()->agreement_version);
        $this->assertFalse($vendor->fresh()->agreementIsOutdated());
    }
}
