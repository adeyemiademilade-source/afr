<?php

namespace Tests\Feature\VendorPortal;

use Inertia\Testing\AssertableInertia as Assert;

class VendorDashboardTest extends VendorPortalTestCase
{
    public function test_dashboard_rolls_up_only_the_vendors_own_work(): void
    {
        $vendor = $this->makeVendor();
        $other = $this->makeVendor();

        $paidJob = $this->approvedJob($vendor, '100000');
        $this->makePayment($paidJob, '40000', ['confirmation_status' => 'confirmed']);
        $this->makeJob($vendor, ['status' => 'completed']);
        $this->approvedJob($other, '999999');

        $this->actingAs($vendor->user)
            ->get('/admin/vendor')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('admin/dashboards/vendor')
                ->where('kpis.total_jobs', 2)
                ->where('kpis.open_jobs', 1)
                ->where('kpis.completed_jobs', 1)
                ->where('kpis.paid_amount', fn ($v) => (float) $v === 40000.0)
                ->where('kpis.outstanding_amount', fn ($v) => (float) $v === 60000.0)
                ->has('recentJobs', 2)
                ->has('recentPayments', 1)
            );
    }

    public function test_attention_counts_returned_invoices_unconfirmed_payments_and_missing_invoices(): void
    {
        $vendor = $this->makeVendor();

        $this->makeJob($vendor, ['quote_status' => 'returned']);
        $this->makeJob($vendor); // in progress, never invoiced
        $paid = $this->approvedJob($vendor);
        $this->makePayment($paid); // confirmation_status defaults to pending
        $this->makeJob($vendor, ['status' => 'pending']);

        $this->actingAs($vendor->user)
            ->get('/admin/vendor')
            ->assertInertia(fn (Assert $page) => $page
                ->where('attention.invoices_returned', 1)
                ->where('attention.invoices_needed', 1)
                ->where('attention.payments_to_confirm', 1)
                ->where('attention.not_started', 1)
            );
    }

    public function test_a_vendor_with_no_jobs_gets_an_empty_dashboard_not_an_error(): void
    {
        $vendor = $this->makeVendor();

        $this->actingAs($vendor->user)
            ->get('/admin/vendor')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('kpis.total_jobs', 0)
                ->where('kpis.paid_amount', fn ($v) => (float) $v === 0.0)
                ->has('recentJobs', 0)
            );
    }

    public function test_other_roles_cannot_open_the_vendor_dashboard(): void
    {
        $this->actingAs($this->makeUser('client'))->get('/admin/vendor')->assertForbidden();
    }
}
