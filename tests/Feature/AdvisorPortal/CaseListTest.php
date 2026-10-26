<?php

namespace Tests\Feature\AdvisorPortal;

use App\Models\Advisor;
use Inertia\Testing\AssertableInertia as Assert;

/**
 * The My Cases list does its searching, filtering, sorting and paging on the
 * server: the page receives one page of rows plus counts for the whole list.
 */
class CaseListTest extends AdvisorPortalTestCase
{
    /** Standalone orders are the simplest "case" to create in bulk. */
    private function ordersFor(Advisor $advisor, int $count, array $attributes = []): array
    {
        $orders = [];

        foreach (range(1, $count) as $i) {
            $orders[] = $this->makeOrder(array_merge(['advisor_id' => $advisor->id], $attributes));
        }

        return $orders;
    }

    private function list(Advisor $advisor, string $query = '')
    {
        return $this->actingAs($advisor->user)->get('/admin/my-cases' . ($query ? "?{$query}" : ''));
    }

    public function test_the_page_only_receives_one_page_of_rows(): void
    {
        $advisor = $this->makeAdvisor();
        $this->ordersFor($advisor, 20);

        $this->list($advisor)
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('admin/dashboards/advisor-cases')
                ->has('cases', 15)
                ->where('pagination.total', 20)
                ->where('pagination.current_page', 1)
                ->where('pagination.last_page', 2)
                ->where('pagination.from', 1)
                ->where('pagination.to', 15)
            );

        $this->list($advisor, 'page=2')
            ->assertInertia(fn (Assert $page) => $page
                ->has('cases', 5)
                ->where('pagination.current_page', 2)
                ->where('pagination.from', 16)
                ->where('pagination.to', 20)
            );
    }

    public function test_a_page_past_the_end_lands_on_the_last_page_and_junk_falls_back_to_defaults(): void
    {
        $advisor = $this->makeAdvisor();
        $this->ordersFor($advisor, 20);

        $this->list($advisor, 'page=99')
            ->assertInertia(fn (Assert $page) => $page->where('pagination.current_page', 2));

        $this->list($advisor, 'page=-4&status=bogus&sort=sideways')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('pagination.current_page', 1)
                ->where('filters.status', 'all')
                ->where('filters.sort', 'newest')
            );
    }

    public function test_an_empty_list_has_one_empty_page(): void
    {
        $this->list($this->makeAdvisor())
            ->assertInertia(fn (Assert $page) => $page
                ->has('cases', 0)
                ->where('pagination.total', 0)
                ->where('pagination.last_page', 1)
                ->where('pagination.from', 0)
                ->where('pagination.to', 0)
                ->where('counts.all', 0)
            );
    }

    public function test_filtering_by_status_narrows_the_list_but_the_counts_still_describe_everything(): void
    {
        $advisor = $this->makeAdvisor();
        $this->ordersFor($advisor, 3);
        $this->ordersFor($advisor, 2, ['status' => 'completed']);
        $this->ordersFor($advisor, 1, ['status' => 'cancelled']);

        $this->list($advisor, 'status=completed')
            ->assertInertia(fn (Assert $page) => $page
                ->has('cases', 2)
                ->where('pagination.total', 2)
                ->where('filters.status', 'completed')
                ->where('cases', fn ($cases) => collect($cases)->every(fn ($c) => $c['status'] === 'completed'))
                ->where('counts.all', 6)
                ->where('counts.in_progress', 3)
                ->where('counts.completed', 2)
                ->where('counts.cancelled', 1)
                ->where('stats.total', 6)
                ->where('stats.in_progress', 3)
                ->where('stats.completed', 2)
            );
    }

    public function test_search_matches_reference_client_and_service_case_insensitively(): void
    {
        $advisor = $this->makeAdvisor();
        $acme = $this->makeClient(['name' => 'Acme Holdings Ltd']);
        $other = $this->makeClient(['name' => 'Zenith Foods']);
        $mine = $this->makeOrder(['advisor_id' => $advisor->id, 'client_id' => $acme->id]);
        $this->makeOrder(['advisor_id' => $advisor->id, 'client_id' => $other->id]);

        // By client name, in the wrong case.
        $this->list($advisor, 'q=' . urlencode('acme HOLD'))
            ->assertInertia(fn (Assert $page) => $page
                ->has('cases', 1)
                ->where('cases.0.reference', $mine->reference)
                ->where('filters.q', 'acme HOLD')
            );

        // By reference.
        $this->list($advisor, 'q=' . urlencode(strtolower($mine->reference)))
            ->assertInertia(fn (Assert $page) => $page->has('cases', 1)->where('cases.0.id', $mine->id));

        // By service name.
        $this->list($advisor, 'q=' . urlencode($mine->service->name))
            ->assertInertia(fn (Assert $page) => $page->has('cases', 1)->where('cases.0.id', $mine->id));

        // No match.
        $this->list($advisor, 'q=nothing-like-this')
            ->assertInertia(fn (Assert $page) => $page->has('cases', 0)->where('pagination.total', 0)->where('counts.all', 2));
    }

    public function test_sorting_by_newest_oldest_and_urgency(): void
    {
        $advisor = $this->makeAdvisor();

        // Three cases (owned engagements carry an SLA) created in a known order.
        $first = $this->makeEngagement(null, $advisor);
        $first->forceFill(['sla_status' => 'on_track', 'created_at' => now()->subDays(3)])->saveQuietly();
        $second = $this->makeEngagement(null, $advisor);
        $second->forceFill(['sla_status' => 'breached', 'created_at' => now()->subDays(2)])->saveQuietly();
        $third = $this->makeEngagement(null, $advisor);
        $third->forceFill(['sla_status' => 'at_risk', 'created_at' => now()->subDay()])->saveQuietly();
        foreach ([$first, $second, $third] as $case) {
            $this->makeOrder(['engagement' => $case, 'advisor_id' => $advisor->id]);
        }
        $done = $this->makeEngagement(null, $advisor);
        $done->forceFill(['sla_status' => 'breached', 'created_at' => now()->subHour()])->saveQuietly();
        $this->makeOrder(['engagement' => $done, 'advisor_id' => $advisor->id, 'status' => 'completed']);

        $ids = fn ($cases) => collect($cases)->pluck('id')->all();

        $this->list($advisor, 'sort=oldest')
            ->assertInertia(fn (Assert $page) => $page
                ->where('cases', fn ($cases) => $ids($cases) === [$first->id, $second->id, $third->id, $done->id]));

        $this->list($advisor)
            ->assertInertia(fn (Assert $page) => $page
                ->where('cases', fn ($cases) => $ids($cases) === [$done->id, $third->id, $second->id, $first->id]));

        // Breached, then at risk, then on track — and the finished case last
        // even though its (old) SLA says breached.
        $this->list($advisor, 'sort=urgency')
            ->assertInertia(fn (Assert $page) => $page
                ->where('cases', fn ($cases) => $ids($cases) === [$second->id, $third->id, $first->id, $done->id]));
    }

    public function test_needs_attention_counts_open_cases_that_are_at_risk_or_breached(): void
    {
        $advisor = $this->makeAdvisor();

        foreach (['at_risk', 'breached', 'on_track'] as $sla) {
            $case = $this->makeEngagement(null, $advisor);
            $case->forceFill(['sla_status' => $sla])->saveQuietly();
            $this->makeOrder(['engagement' => $case, 'advisor_id' => $advisor->id]);
        }
        $closed = $this->makeEngagement(null, $advisor);
        $closed->forceFill(['sla_status' => 'breached'])->saveQuietly();
        $this->makeOrder(['engagement' => $closed, 'advisor_id' => $advisor->id, 'status' => 'completed']);

        $this->list($advisor)
            ->assertInertia(fn (Assert $page) => $page->where('stats.needs_attention', 2));
    }

    public function test_the_paged_list_still_only_contains_this_advisors_cases(): void
    {
        $me = $this->makeAdvisor();
        $other = $this->makeAdvisor();
        $this->ordersFor($me, 2);
        $this->ordersFor($other, 5);

        $this->list($me)
            ->assertInertia(fn (Assert $page) => $page
                ->has('cases', 2)
                ->where('counts.all', 2)
                ->where('stats.total', 2)
            );
    }

    public function test_rows_still_carry_the_document_counts_with_the_lighter_document_loading(): void
    {
        $advisor = $this->makeAdvisor();
        $case = $this->makeEngagement(null, $advisor);
        $filing = $this->makeOrder(['engagement' => $case, 'advisor_id' => $advisor->id, 'details' => ['documents_required' => 3]]);
        $this->makeDocument($filing, ['status' => 'approved']);
        $this->makeDocument($filing, ['status' => 'pending']);
        $this->makeDocument($case, ['status' => 'pending']);

        $this->list($advisor)
            ->assertInertia(fn (Assert $page) => $page
                ->where('cases.0.documents_required', 3)
                ->where('cases.0.documents_uploaded', 2)
                ->where('cases.0.documents_pending', 2)
            );
    }
}
