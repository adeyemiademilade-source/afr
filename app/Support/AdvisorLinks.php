<?php

namespace App\Support;

use App\Enums\UserRole;
use App\Models\Client;
use App\Models\Engagement;
use App\Models\ServiceOrder;

/**
 * Where an advisor notification should take its recipient.
 *
 * Advisors (the `agent` role) work from My Cases / the advisor chat — the
 * staff screens (/admin/engagements, /admin/service-orders) sit behind
 * modules they don't have, so linking there is a 403 (the same trap the
 * "call assigned" notification had). An admin who also has an advisor
 * profile keeps the staff screens, since the my-cases routes are
 * role:agent only.
 */
class AdvisorLinks
{
    private static function isAgent(object $user): bool
    {
        $role = $user->role instanceof UserRole ? $user->role->value : $user->role;

        return $role === UserRole::Agent->value;
    }

    public static function engagement(object $user, Engagement $engagement): string
    {
        return self::isAgent($user)
            ? url("/admin/my-cases/{$engagement->id}")
            : url("/admin/engagements/{$engagement->id}");
    }

    public static function order(object $user, ServiceOrder $order): string
    {
        // AdvisorCaseController::showOrder() redirects a filing that sits
        // inside a case to that case's page, so one URL covers both kinds.
        return self::isAgent($user)
            ? url("/admin/my-cases/orders/{$order->id}")
            : url("/admin/service-orders/{$order->id}");
    }

    public static function chat(object $user, Client $client): string
    {
        return url("/admin/advisor-chat/{$client->id}");
    }
}
