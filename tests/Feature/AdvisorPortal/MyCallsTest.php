<?php

namespace Tests\Feature\AdvisorPortal;

use App\Models\CallBooking;
use App\Notifications\CallBookingAssignedNotification;
use Inertia\Testing\AssertableInertia as Assert;

/**
 * "My Calls": an advisor sees and closes only the calls admin assigned to
 * them. The page used to be a 403 (the notification linked to a staff-only
 * module), and there was no way to mark a call done.
 */
class MyCallsTest extends AdvisorPortalTestCase
{
    public function test_only_advisors_can_open_my_calls(): void
    {
        foreach (['client', 'staff', 'vendor'] as $role) {
            $this->actingAs($this->makeUser($role))->get('/admin/my-calls')->assertForbidden();
        }

        $this->actingAs($this->makeUser('agent'))->get('/admin/my-calls')->assertForbidden();
    }

    public function test_an_advisor_sees_only_their_own_calls(): void
    {
        $me = $this->makeAdvisor();
        $other = $this->makeAdvisor();

        $mine = $this->makeCall($me);
        $done = $this->makeCall($me, ['status' => CallBooking::STATUS_COMPLETED]);
        $this->makeCall($other);
        $this->makeCall(null, ['status' => CallBooking::STATUS_PENDING]);

        $this->actingAs($me->user)
            ->get('/admin/my-calls')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('admin/dashboards/advisor-calls')
                ->has('calls', 2)
                ->where('calls', fn ($calls) => collect($calls)->pluck('reference')->sort()->values()->all()
                    === collect([$mine->reference, $done->reference])->sort()->values()->all())
                ->where('counts.upcoming', 1)
                ->where('counts.completed', 1)
            );
    }

    public function test_upcoming_calls_come_first_soonest_first_and_unscheduled_last(): void
    {
        $me = $this->makeAdvisor();
        $later = $this->makeCall($me, ['scheduled_at' => now()->addDays(3)]);
        $unscheduled = $this->makeCall($me, ['scheduled_at' => null]);
        $sooner = $this->makeCall($me, ['scheduled_at' => now()->addDay()]);
        $finished = $this->makeCall($me, ['status' => CallBooking::STATUS_COMPLETED]);

        $this->actingAs($me->user)
            ->get('/admin/my-calls')
            ->assertInertia(fn (Assert $page) => $page
                ->where('calls', fn ($calls) => collect($calls)->pluck('id')->all()
                    === [$sooner->id, $later->id, $unscheduled->id, $finished->id])
            );
    }

    public function test_an_advisor_can_mark_their_call_done_and_move_it_back(): void
    {
        $me = $this->makeAdvisor();
        $call = $this->makeCall($me);

        $this->actingAs($me->user)
            ->patch("/admin/my-calls/{$call->id}", ['status' => 'completed'])
            ->assertRedirect()
            ->assertSessionHas('status');
        $this->assertSame('completed', $this->fresh($call, 'status'));

        $this->patch("/admin/my-calls/{$call->id}", ['status' => 'assigned'])->assertRedirect();
        $this->assertSame('assigned', $this->fresh($call, 'status'));
    }

    public function test_an_advisor_cannot_cancel_or_set_any_other_status(): void
    {
        $me = $this->makeAdvisor();
        $call = $this->makeCall($me);

        foreach (['cancelled', 'pending', 'bogus'] as $status) {
            $this->actingAs($me->user)
                ->patch("/admin/my-calls/{$call->id}", ['status' => $status])
                ->assertSessionHasErrors('status');
        }

        $this->assertSame('assigned', $this->fresh($call, 'status'));
    }

    public function test_an_advisor_cannot_touch_someone_elses_or_an_unassigned_call(): void
    {
        $me = $this->makeAdvisor();
        $other = $this->makeAdvisor();
        $theirs = $this->makeCall($other);
        $unassigned = $this->makeCall(null, ['status' => CallBooking::STATUS_PENDING]);

        $this->actingAs($me->user);

        $this->patch("/admin/my-calls/{$theirs->id}", ['status' => 'completed'])->assertForbidden();
        $this->patch("/admin/my-calls/{$unassigned->id}", ['status' => 'completed'])->assertForbidden();

        $this->assertSame('assigned', $this->fresh($theirs, 'status'));
        $this->assertSame('pending', $this->fresh($unassigned, 'status'));
    }

    public function test_a_cancelled_call_stays_exactly_as_admin_left_it(): void
    {
        $me = $this->makeAdvisor();
        $call = $this->makeCall($me, ['status' => CallBooking::STATUS_CANCELLED]);

        $this->actingAs($me->user)
            ->patch("/admin/my-calls/{$call->id}", ['status' => 'completed'])
            ->assertSessionHas('error');

        $this->assertSame('cancelled', $this->fresh($call, 'status'));
    }

    public function test_the_assigned_notification_links_advisors_to_my_calls_and_others_to_the_staff_page(): void
    {
        $advisor = $this->makeAdvisor();
        $call = $this->makeCall($advisor);
        $admin = $this->makeUser('admin');

        $this->assertSame(
            url('/admin/my-calls'),
            (new CallBookingAssignedNotification($call))->toArray($advisor->user)['url']
        );
        $this->assertSame(
            url('/admin/call-bookings'),
            (new CallBookingAssignedNotification($call))->toArray($admin)['url']
        );
    }
}
