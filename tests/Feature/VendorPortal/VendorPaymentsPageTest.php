<?php

namespace Tests\Feature\VendorPortal;

use Inertia\Testing\AssertableInertia as Assert;

class VendorPaymentsPageTest extends VendorPortalTestCase
{
    public function test_totals_counts_and_invoices_cover_only_this_vendor(): void
    {
        $vendor = $this->makeVendor(['bank_name' => 'Test Bank', 'account_number' => '0123456789']);
        $other = $this->makeVendor();

        $job = $this->approvedJob($vendor, '100000');
        $this->makePayment($job, '30000', ['confirmation_status' => 'confirmed']);
        $this->makePayment($job, '20000');
        $this->makeJob($vendor, ['quote_status' => 'submitted', 'quoted_amount' => '5000']);

        $otherJob = $this->approvedJob($other, '777777');
        $this->makePayment($otherJob, '1000');

        $this->actingAs($vendor->user)
            ->get('/admin/my-payments')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('admin/dashboards/vendor-payments')
                ->where('totals.invoiced_amount', fn ($v) => (float) $v === 100000.0)
                ->where('totals.paid_amount', fn ($v) => (float) $v === 50000.0)
                ->where('totals.outstanding_amount', fn ($v) => (float) $v === 50000.0)
                ->where('totals.in_review_amount', fn ($v) => (float) $v === 5000.0)
                ->where('counts.all', 2)
                ->where('counts.pending', 1)
                ->where('counts.confirmed', 1)
                ->has('payments', 2)
                ->has('invoices', 2)
                ->where('payout.account_last4', '6789')
            );
    }

    public function test_the_full_account_number_is_never_sent_to_the_page(): void
    {
        $vendor = $this->makeVendor(['bank_name' => 'Test Bank', 'account_number' => '0123456789']);

        $response = $this->actingAs($vendor->user)->get('/admin/my-payments');

        $this->assertStringNotContainsString('0123456789', $response->getContent());
    }

    public function test_only_vendors_can_open_the_page(): void
    {
        $this->actingAs($this->makeUser('client'))->get('/admin/my-payments')->assertForbidden();
        $this->actingAs($this->makeUser('agent'))->get('/admin/my-payments')->assertForbidden();
    }
}
