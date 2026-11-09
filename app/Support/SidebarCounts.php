<?php

namespace App\Support;

use App\Models\Advisor;
use App\Models\BusinessEnquiry;
use App\Models\CallBooking;
use App\Models\Client;
use App\Models\ComplianceObligation;
use App\Models\Document;
use App\Models\Engagement;
use App\Models\GuestConversation;
use App\Models\Message;
use App\Models\Module;
use App\Models\Payment;
use App\Models\QuoteRequest;
use App\Models\ServiceOrder;
use App\Models\Ticket;
use App\Models\Vendor;

/**
 * The red numbers on every sidebar item, for every portal.
 *
 * Returns [href => ['todo' => int, 'notifications' => int]], zero entries left
 * out. Two different numbers:
 *
 *  - todo: rows in that section waiting on THIS user (same rule that
 *    highlights the table rows — models' attentionReason()/needsAttention()).
 *  - notifications: this user's UNREAD bell notifications whose link points
 *    into that section.
 *
 * Add a to-do rule by adding a line to todo(); add a menu item that should
 * receive notification counts by listing its href in hrefs().
 */
class SidebarCounts
{
    /** @return array<string, array{todo: int, notifications: int}> */
    public static function for(object $user): array
    {
        $role = $user->role instanceof \BackedEnum ? $user->role->value : (string) $user->role;
        if ($role === '') {
            return [];
        }

        $todo = self::todo($user, $role);
        $notes = self::notifications($user, self::hrefs($role));

        $out = [];
        foreach (array_unique([...array_keys($todo), ...array_keys($notes)]) as $href) {
            $t = (int) ($todo[$href] ?? 0);
            $n = (int) ($notes[$href] ?? 0);
            if ($t > 0 || $n > 0) {
                $out[$href] = ['todo' => $t, 'notifications' => $n];
            }
        }

        return $out;
    }

    /** Every sidebar href (main + secondary) that exists for the role. */
    private static function hrefs(string $role): array
    {
        return match ($role) {
            'admin', 'staff' => [
                '/admin/engagements', '/admin/cac-name-searches', '/admin/kyc-verifications',
                '/admin/domain-name-searches', '/admin/compliance-obligations', '/admin/documents',
                '/admin/packages', '/admin/service-orders', '/admin/payments', '/admin/accounting',
                '/admin/users', '/admin/clients', '/admin/vendors', '/admin/advisors', '/admin/roles',
                '/admin/advisor-chat', '/admin/guest-chat', '/admin/pages', '/admin/virtual-address',
                '/admin/locations', '/admin/services', '/admin/service-types', '/admin/quote-requests',
                '/admin/call-bookings', '/admin/business-enquiries', '/admin/hosting-services', '/admin/tickets',
            ],
            'agent' => [
                '/admin/my-cases', '/admin/my-calls', '/admin/my-advisor-profile', '/admin/advisor-chat',
                '/admin/guest-chat', '/admin/kyc-verifications', '/admin/tickets',
            ],
            'vendor' => ['/admin/my-jobs', '/admin/my-payments', '/admin/my-profile'],
            'client' => ['/portal/services/orders', '/portal/services', '/portal/advisor', '/portal/support'],
            default => [],
        };
    }

    /** Links that don't start with their menu item's own path. */
    private const ALIASES = [
        '/portal/business-registration' => '/portal/services/orders',
        '/portal/cart' => '/portal/services/orders',
    ];

    /** @return array<string, int> */
    private static function notifications(object $user, array $hrefs): array
    {
        $rows = $user->unreadNotifications()->latest()->limit(300)->get(['data']);
        $counts = [];

        foreach ($rows as $row) {
            $url = is_array($row->data) ? ($row->data['url'] ?? null) : null;
            $path = is_string($url) ? rtrim((string) parse_url($url, PHP_URL_PATH), '/') : '';
            if ($path === '') {
                continue;
            }

            foreach (self::ALIASES as $prefix => $target) {
                if ($path === $prefix || str_starts_with($path, $prefix . '/')) {
                    $path = $target;
                    break;
                }
            }

            $best = null;
            foreach ($hrefs as $href) {
                if (($path === $href || str_starts_with($path, $href . '/')) && ($best === null || strlen($href) > strlen($best))) {
                    $best = $href;
                }
            }
            if ($best !== null) {
                $counts[$best] = ($counts[$best] ?? 0) + 1;
            }
        }

        return $counts;
    }

    /** @return array<string, int> */
    private static function todo(object $user, string $role): array
    {
        return match ($role) {
            'admin', 'staff' => self::staffTodo($user, $role),
            'agent' => self::advisorTodo($user),
            'vendor' => self::vendorTodo($user),
            'client' => self::clientTodo($user),
            default => [],
        };
    }

    private static function staffTodo(object $user, string $role): array
    {
        $isAdmin = $role === 'admin';
        $modules = $isAdmin ? [] : Module::accessibleTo($role)->pluck('key')->all();
        $can = fn (string $key) => $isAdmin || in_array($key, $modules, true);

        $out = [];
        $count = function (string $href, string $module, string $model) use (&$out, $can) {
            if ($can($module)) {
                $out[$href] = $model::needsAttention()->count();
            }
        };

        $count('/admin/engagements', 'engagements', Engagement::class);
        $count('/admin/documents', 'documents', Document::class);
        $count('/admin/payments', 'payments', Payment::class);
        $count('/admin/compliance-obligations', 'compliance-obligations', ComplianceObligation::class);
        $count('/admin/service-orders', 'service-orders', ServiceOrder::class);
        $count('/admin/clients', 'clients', Client::class);
        $count('/admin/vendors', 'vendors', Vendor::class);
        $count('/admin/advisors', 'advisors', Advisor::class);
        $count('/admin/quote-requests', 'quote-requests', QuoteRequest::class);
        $count('/admin/call-bookings', 'call-bookings', CallBooking::class);
        $count('/admin/business-enquiries', 'business-enquiries', BusinessEnquiry::class);

        // Tickets waiting on the department, within what this person may see.
        if ($can('tickets')) {
            $out['/admin/tickets'] = Ticket::visibleTo($user)->awaitingStaff()->count();
        }

        if ($isAdmin) {
            // Messages (admin has the inbox + website visitor chats).
            $out['/admin/advisor-chat'] = self::unreadThreads($user, null);
            $out['/admin/guest-chat'] = GuestConversation::needsAttention()->count();
        }

        return $out;
    }

    private static function advisorTodo(object $user): array
    {
        $advisor = $user->advisor;
        if (! $advisor) {
            return [];
        }

        $out = [
            '/admin/my-cases' => AdvisorCases::rows($advisor)->where('needs_attention', true)->count(),
            '/admin/my-calls' => CallBooking::where('advisor_id', $advisor->id)
                ->where('status', CallBooking::STATUS_ASSIGNED)->count(),
            '/admin/advisor-chat' => self::unreadThreads($user, $advisor),
            '/admin/guest-chat' => GuestConversation::where('status', 'open')->count(),
            '/admin/tickets' => Ticket::visibleTo($user)->awaitingStaff()->count(),
        ];

        // Not submitted yet, or sent back: the advisor has to act on their own profile.
        if (empty($advisor->profile_submitted_at) || $advisor->verification_status === 'rejected') {
            $out['/admin/my-advisor-profile'] = 1;
        }

        return $out;
    }

    private static function vendorTodo(object $user): array
    {
        $vendor = $user->vendor;
        if (! $vendor) {
            return [];
        }

        $rows = VendorJobs::rows($vendor);
        $out = [
            '/admin/my-jobs' => $rows->where('needs_attention', true)->count(),
            '/admin/my-payments' => (int) $rows->sum('payments_to_confirm'),
        ];

        // Registration to finish, changes asked for, or the partnership
        // agreement waiting to be accepted — all handled from the profile page.
        if (empty($vendor->profile_submitted_at)
            || $vendor->verification_status === 'rejected'
            || $vendor->agreementIsRequested()) {
            $out['/admin/my-profile'] = 1;
        }

        return $out;
    }

    private static function clientTodo(object $user): array
    {
        $client = $user->client;
        if (! $client) {
            return [];
        }

        return [
            '/portal/services/orders' => ClientAttention::orderCount($client),
            '/portal/advisor' => Message::where('client_id', $client->id)
                ->whereNull('read_at')
                ->where('sender_id', '!=', $user->id)
                ->count(),
            '/portal/support' => Ticket::where('client_id', $client->id)
                ->where('status', Ticket::STATUS_AWAITING_CLIENT)->count(),
        ];
    }

    /** Client chat threads with at least one unread message for this user. */
    private static function unreadThreads(object $user, ?Advisor $advisor): int
    {
        $q = Message::query()->whereNull('read_at')->where('sender_id', '!=', $user->id);

        if ($advisor) {
            $ids = AdvisorClients::inbox($user)->pluck('id');
            $q->whereIn('client_id', $ids);
        }

        return (int) $q->distinct()->count('client_id');
    }
}
