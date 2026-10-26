<?php

namespace App\Support;

use App\Models\Advisor;
use App\Models\CaseDiscussionMessage;
use App\Models\Engagement;
use App\Models\ServiceOrder;
use App\Models\User;
use App\Notifications\CaseDiscussionMessagePostedNotification;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;

/**
 * The internal discussion on a case or standalone order (admin/staff and the
 * advisors on it; never the client). Reads apply the same visibility rules as
 * the rest of My Cases (see CaseActivityFeed): the owner of a case — and
 * admin/staff — read all of it; an advisor who only holds some of its filings
 * reads the case-wide messages plus those on their own filings.
 *
 * Every reader gets the same payload shape (what
 * resources/js/components/admin/case-discussion.tsx expects), with `mine`
 * marking the viewer's own messages.
 */
class CaseDiscussion
{
    /** Newest messages kept on screen; the table keeps everything. */
    private const LIMIT = 200;

    /** One email per recipient per thread in this window; the bell entry is always sent. */
    private const MAIL_BURST_MINUTES = 10;

    /** Whole case — admin/staff, and the advisor who owns it. */
    public static function forEngagement(Engagement $engagement, int $viewerId): array
    {
        return self::payloads(
            CaseDiscussionMessage::query()->where('engagement_id', $engagement->id),
            $viewerId
        );
    }

    /** What $advisor is allowed to read of $engagement's discussion. */
    public static function forAdvisorOnEngagement(Engagement $engagement, Advisor $advisor, int $viewerId): array
    {
        if (AdvisorCases::owns($engagement, $advisor)) {
            return self::forEngagement($engagement, $viewerId);
        }

        $orderIds = $engagement->serviceOrders()
            ->where('advisor_id', $advisor->id)
            ->pluck('id');

        return self::payloads(
            CaseDiscussionMessage::query()
                ->where('engagement_id', $engagement->id)
                ->where(fn (Builder $q) => $q->whereNull('service_order_id')->orWhereIn('service_order_id', $orderIds)),
            $viewerId
        );
    }

    /** A single order's own thread. */
    public static function forOrder(ServiceOrder $order, int $viewerId): array
    {
        return self::payloads(
            CaseDiscussionMessage::query()->where('service_order_id', $order->id),
            $viewerId
        );
    }

    /**
     * Adds a message. $target is the case (case-wide) or one filing; a
     * filing's message is anchored to its case too when it has one.
     */
    public static function post(User $by, Engagement|ServiceOrder $target, string $body): CaseDiscussionMessage
    {
        [$engagementId, $orderId] = $target instanceof ServiceOrder
            ? [$target->engagement_id, $target->id]
            : [$target->id, null];

        $message = CaseDiscussionMessage::create([
            'engagement_id' => $engagementId,
            'service_order_id' => $orderId,
            'user_id' => $by->id,
            'author_name' => $by->name,
            'author_role' => self::roleOf($by),
            'body' => trim($body),
        ]);

        // This is the only way a message gets written, so it's the one place
        // that tells the people who can read it.
        self::notify($message);

        return $message;
    }

    /**
     * The advisors who can read $message and should hear about it — everyone
     * but its author. Admin/staff are not pinged (they read the thread on the
     * admin pages); the client never sees the discussion at all.
     *
     *   - case-wide message: the case owner and every advisor holding a filing of it;
     *   - message on one filing: the case owner and that filing's advisor;
     *   - standalone order: the advisor holding it.
     *
     * @return Collection<int, User>
     */
    public static function recipients(CaseDiscussionMessage $message): Collection
    {
        $advisorIds = collect();

        if ($message->engagement_id) {
            $engagement = $message->engagement()->with('serviceOrders')->first();

            // The owner reads everything on the case.
            $advisorIds->push($engagement?->advisor_id);

            if ($message->service_order_id) {
                $advisorIds->push($engagement?->serviceOrders->firstWhere('id', $message->service_order_id)?->advisor_id);
            } else {
                $engagement?->serviceOrders->each(fn (ServiceOrder $o) => $advisorIds->push($o->advisor_id));
            }
        } elseif ($message->service_order_id) {
            $advisorIds->push($message->serviceOrder?->advisor_id);
        }

        return Advisor::with('user')
            ->whereIn('id', $advisorIds->filter()->unique()->values())
            ->get()
            ->map(fn (Advisor $a) => $a->user)
            ->filter(fn (?User $u) => $u && (int) $u->id !== (int) $message->user_id)
            ->unique('id')
            ->values();
    }

    public static function notify(CaseDiscussionMessage $message): void
    {
        $thread = $message->engagement_id ? 'engagement:' . $message->engagement_id : 'order:' . $message->service_order_id;

        foreach (self::recipients($message) as $user) {
            $sendMail = Cache::add("case-discussion-mail:{$user->id}:{$thread}", true, now()->addMinutes(self::MAIL_BURST_MINUTES));

            $user->notify(new CaseDiscussionMessagePostedNotification($message, $sendMail));
        }
    }

    private static function roleOf(User $user): ?string
    {
        $role = $user->role;

        return $role instanceof \BackedEnum ? (string) $role->value : ($role !== null ? (string) $role : null);
    }

    private static function payloads(Builder $query, int $viewerId): array
    {
        return $query
            ->with(['serviceOrder:id,reference,service_id', 'serviceOrder.service:id,name'])
            // Oldest first so it reads like a conversation; id breaks ties.
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->limit(self::LIMIT)
            ->get()
            ->reverse()
            ->map(fn (CaseDiscussionMessage $m) => [
                'id' => $m->id,
                'body' => $m->body,
                'author_name' => $m->author_name,
                'author_role' => $m->author_role,
                'mine' => $m->user_id !== null && (int) $m->user_id === $viewerId,
                'created_at' => $m->created_at,
                'filing' => $m->serviceOrder
                    ? trim($m->serviceOrder->reference . ' · ' . ($m->serviceOrder->service?->name ?? ''), ' ·')
                    : null,
            ])
            ->values()
            ->all();
    }
}
