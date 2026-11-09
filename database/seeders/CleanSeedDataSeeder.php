<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Strips the demo data out of the database and leaves a clean, launch-ready
 * install.
 *
 * KEEPS
 *   - Every account with role "admin" or "guest", plus any email listed in
 *     KEEP_USER_EMAILS (comma separated). Nothing else survives in `users`.
 *   - The whole catalogue and site content: services, service types/phases/
 *     groups, packages, pages and sections, articles, modules, domain TLD
 *     prices, job titles, departments, vendor types/categories, locations.
 *   - Records that don't belong to any person or order: newsletter
 *     subscribers, business enquiries, quote requests/invoices, call
 *     bookings, guest chats, CAC/domain/KYC search logs, the CAC wallet
 *     ledger, expenses and settings. (Anything that pointed at a removed
 *     client or user is simply un-linked, as the foreign keys already say.)
 *
 * REMOVES
 *   - Every other user account (the demo clients and advisors, and also real
 *     sign-ups, vendors and staff — see the summary it prints first).
 *   - clients, advisors, engagements, service orders, branding / virtual
 *     address / digital marketing / hosting orders, payments, documents and
 *     document requests, compliance obligations, case notes/activity/
 *     discussion, order comments, chat messages, tickets, vendors with their
 *     documents/messages/payments, and job assignments with their files and
 *     reports. Auto-increment counters on those tables are reset.
 *
 * It does NOT delete uploaded files from storage; remove those separately.
 *
 * USAGE (nothing is deleted until you confirm):
 *
 *     php artisan db:seed --class=CleanSeedDataSeeder
 *
 *   Extra accounts to keep (e.g. an existing guest login):
 *
 *     KEEP_USER_EMAILS="guest@example.com,other@example.com" \
 *         php artisan db:seed --class=CleanSeedDataSeeder
 *
 *   Non-interactive (deploy scripts); skips the prompt:
 *
 *     CLEAN_SEED_CONFIRMED=true php artisan db:seed --class=CleanSeedDataSeeder --force
 *
 *   These are read from the process environment on purpose (not .env), so a
 *   cached config can never silently turn the confirmation off.
 *
 * Do not add this to DatabaseSeeder: it is a one-off clean-up.
 */
class CleanSeedDataSeeder extends Seeder
{
    /** Roles whose accounts are always kept. */
    private const KEEP_ROLES = ['admin', 'guest'];

    /**
     * Emptied completely, children before parents so restrict-type foreign
     * keys never block the delete.
     *
     * @var array<int, string>
     */
    private const WIPE = [
        'ticket_attachments',
        'ticket_messages',
        'tickets',
        'vendor_payments',
        'job_assignment_files',
        'job_assignment_reports',
        'job_assignments',
        'vendor_messages',
        'vendor_documents',
        'service_type_vendor',
        'vendors',
        'payments',
        'compliance_obligations',
        'document_requests',
        'documents',
        'case_discussion_messages',
        'case_notes',
        'case_activities',
        'order_comments',
        'messages',
        'hosting_subscriptions',
        'virtual_address_orders',
        'digital_marketing_orders',
        'branding_orders',
        'service_orders',
        'engagements',
        'clients',
        'advisors',
    ];

    public function run(): void
    {
        $keepIds = $this->keptUserIds();

        if (! $this->hasKeptAdmin($keepIds)) {
            $this->command?->error('No admin account would be left, so nothing was changed.');

            return;
        }

        $this->summarise($keepIds);

        if (! $this->confirmed()) {
            $this->command?->warn('Cancelled — nothing was changed.');

            return;
        }

        $emptied = [];

        DB::transaction(function () use ($keepIds, &$emptied) {
            foreach (self::WIPE as $table) {
                if (Schema::hasTable($table)) {
                    DB::table($table)->delete();
                    $emptied[] = $table;
                }
            }

            $this->removeUsers($keepIds);
        });

        // ALTER TABLE commits implicitly on MySQL, so this runs after the
        // transaction rather than inside it.
        foreach ($emptied as $table) {
            $this->resetIds($table);
        }

        $this->command?->info('Done. Kept ' . count($keepIds) . ' account(s) and all catalogue/site content.');
    }

    /**
     * @return array<int, int>
     */
    private function keptUserIds(): array
    {
        $emails = collect(explode(',', (string) getenv('KEEP_USER_EMAILS')))
            ->map(fn ($e) => strtolower(trim($e)))
            ->filter();

        // Interactive runs may name extra accounts to keep at the prompt.
        if ($emails->isEmpty() && $this->command) {
            $answer = (string) $this->command->ask(
                'Extra account emails to keep besides admin/guest accounts (comma separated, blank for none)',
                ''
            );
            $emails = collect(explode(',', $answer))->map(fn ($e) => strtolower(trim($e)))->filter();
        }

        return DB::table('users')
            ->where(function ($q) use ($emails) {
                $q->whereIn('role', self::KEEP_ROLES);

                if ($emails->isNotEmpty()) {
                    $q->orWhereIn(DB::raw('LOWER(email)'), $emails->all());
                }
            })
            ->pluck('id')
            ->map(fn ($id) => (int) $id)
            ->all();
    }

    /**
     * @param  array<int, int>  $keepIds
     */
    private function hasKeptAdmin(array $keepIds): bool
    {
        return $keepIds !== []
            && DB::table('users')->whereIn('id', $keepIds)->where('role', 'admin')->exists();
    }

    /**
     * @param  array<int, int>  $keepIds
     */
    private function summarise(array $keepIds): void
    {
        if (! $this->command) {
            return;
        }

        $this->command->info('Accounts that will be KEPT:');
        $this->command->table(
            ['id', 'email', 'role'],
            DB::table('users')->whereIn('id', $keepIds)->orderBy('id')->get(['id', 'email', 'role'])
                ->map(fn ($u) => (array) $u)->all()
        );

        $removed = DB::table('users')->whereNotIn('id', $keepIds)
            ->selectRaw('role, COUNT(*) as total')->groupBy('role')->orderBy('role')->get();

        $this->command->warn('Accounts that will be DELETED:');
        $this->command->table(
            ['role', 'accounts'],
            $removed->map(fn ($r) => [$r->role, $r->total])->all() ?: [['(none)', 0]]
        );

        $rows = [];
        foreach (self::WIPE as $table) {
            if (Schema::hasTable($table) && ($count = DB::table($table)->count()) > 0) {
                $rows[] = [$table, $count];
            }
        }

        $this->command->warn('Rows that will be DELETED (tables not listed are already empty):');
        $this->command->table(['table', 'rows'], $rows ?: [['(none)', 0]]);
        $this->command->warn('This includes real customers, vendors and orders if the database has any.');
    }

    private function confirmed(): bool
    {
        if (filter_var(getenv('CLEAN_SEED_CONFIRMED'), FILTER_VALIDATE_BOOLEAN)) {
            return true;
        }

        return (bool) $this->command?->confirm('Delete all of the above? This cannot be undone.', false);
    }

    /**
     * Delete every account not in $keepIds, and the rows keyed to them that
     * the wipe above doesn't already cover.
     *
     * @param  array<int, int>  $keepIds
     */
    private function removeUsers(array $keepIds): void
    {
        $gone = DB::table('users')->whereNotIn('id', $keepIds);
        $goneEmails = (clone $gone)->pluck('email')->all();
        $goneIds = (clone $gone)->pluck('id')->all();

        foreach (array_chunk($goneIds, 500) as $ids) {
            if (Schema::hasTable('department_user')) {
                DB::table('department_user')->whereIn('user_id', $ids)->delete();
            }

            if (Schema::hasTable('notifications')) {
                DB::table('notifications')
                    ->where('notifiable_type', \App\Models\User::class)
                    ->whereIn('notifiable_id', $ids)
                    ->delete();
            }

            if (Schema::hasTable('personal_access_tokens')) {
                DB::table('personal_access_tokens')
                    ->where('tokenable_type', \App\Models\User::class)
                    ->whereIn('tokenable_id', $ids)
                    ->delete();
            }

            if (Schema::hasTable('sessions')) {
                DB::table('sessions')->whereIn('user_id', $ids)->delete();
            }
        }

        if ($goneEmails && Schema::hasTable('password_reset_tokens')) {
            foreach (array_chunk($goneEmails, 500) as $emails) {
                DB::table('password_reset_tokens')->whereIn('email', $emails)->delete();
            }
        }

        DB::table('users')->whereNotIn('id', $keepIds)->delete();
    }

    /** Best effort: start the id counter of an emptied table back at 1. */
    private function resetIds(string $table): void
    {
        try {
            match (DB::getDriverName()) {
                'mysql', 'mariadb' => DB::statement("ALTER TABLE `{$table}` AUTO_INCREMENT = 1"),
                'sqlite' => DB::delete('DELETE FROM sqlite_sequence WHERE name = ?', [$table]),
                'pgsql' => DB::statement("ALTER SEQUENCE \"{$table}_id_seq\" RESTART WITH 1"),
                default => null,
            };
        } catch (\Throwable) {
            // Cosmetic only; a table without an id sequence is fine.
        }
    }
}
