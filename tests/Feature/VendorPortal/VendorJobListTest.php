<?php

namespace Tests\Feature\VendorPortal;

use App\Models\Vendor;
use Inertia\Testing\AssertableInertia as Assert;

class VendorJobListTest extends VendorPortalTestCase
{
    private function list(Vendor $vendor, string $query = '')
    {
        return $this->actingAs($vendor->user)->get('/admin/my-jobs' . ($query ? "?{$query}" : ''));
    }

    public function test_the_page_only_receives_one_page_of_rows(): void
    {
        $vendor = $this->makeVendor();
        foreach (range(1, 20) as $i) {
            $this->makeJob($vendor);
        }

        $this->list($vendor)
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('admin/dashboards/vendor-jobs')
                ->has('jobs', 15)
                ->where('pagination.total', 20)
                ->where('pagination.last_page', 2)
            );

        $this->list($vendor, 'page=2')
            ->assertInertia(fn (Assert $page) => $page->has('jobs', 5)->where('pagination.from', 16));
    }

    public function test_status_filter_counts_and_junk_input(): void
    {
        $vendor = $this->makeVendor();
        $this->makeJob($vendor, ['status' => 'completed']);
        $this->makeJob($vendor, ['status' => 'in_progress']);
        $this->makeJob($vendor, ['status' => 'in_progress']);

        $this->list($vendor, 'status=in_progress')
            ->assertInertia(fn (Assert $page) => $page
                ->has('jobs', 2)
                ->where('counts.all', 3)
                ->where('counts.completed', 1)
            );

        $this->list($vendor, 'page=-4&status=bogus&sort=sideways&q[]=x')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('filters.status', 'all')
                ->where('filters.sort', 'newest')
                ->where('filters.q', '')
            );
    }

    public function test_search_matches_the_client_name(): void
    {
        $vendor = $this->makeVendor();
        $job = $this->makeJob($vendor);
        $this->makeJob($vendor);

        $name = $job->assignable->client->name;

        $this->list($vendor, 'q=' . urlencode($name))
            ->assertInertia(fn (Assert $page) => $page->has('jobs', 1)->where('jobs.0.id', $job->id));
    }

    public function test_needs_action_sort_puts_returned_invoices_first(): void
    {
        $vendor = $this->makeVendor();
        $plain = $this->makeJob($vendor, ['status' => 'on_hold']);
        $returned = $this->makeJob($vendor, ['status' => 'on_hold', 'quote_status' => 'returned']);

        $this->list($vendor, 'sort=action')
            ->assertInertia(fn (Assert $page) => $page
                ->where('jobs.0.id', $returned->id)
                ->where('jobs.1.id', $plain->id)
            );
    }

    public function test_a_vendor_never_sees_another_vendors_jobs(): void
    {
        $vendor = $this->makeVendor();
        $other = $this->makeVendor();
        $this->makeJob($other);

        $this->list($vendor)
            ->assertInertia(fn (Assert $page) => $page->has('jobs', 0)->where('counts.all', 0));
    }
}
