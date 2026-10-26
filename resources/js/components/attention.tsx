import { usePage } from '@inertiajs/react';
import { Bell } from 'lucide-react';
import { toUrl } from '@/lib/utils';

/**
 * Red counts on sidebar items + highlighting for table rows that need
 * somebody's attention. Numbers come from App\Support\SidebarCounts (shared
 * prop `sidebarCounts`); row flags (`needs_attention`, `attention_reason`)
 * come from each model's attentionReason() — one rule for both.
 */
type Counts = Record<string, { todo: number; notifications: number }>;

export function useSidebarCounts(): Counts {
    const { sidebarCounts } = usePage().props as { sidebarCounts?: Counts };

    return sidebarCounts ?? {};
}

const cap = (n: number) => (n > 99 ? '99+' : String(n));

/** Solid red pill = to-do; red-outlined pill with a bell = unread notifications. */
export function NavCounts({
    href,
    className = '',
}: {
    href: Parameters<typeof toUrl>[0];
    className?: string;
}) {
    const counts = useSidebarCounts();
    const entry = counts[toUrl(href)];

    if (!entry) {
        return null;
    }

    const { todo, notifications } = entry;

    return (
        <span
            className={`ml-auto flex shrink-0 items-center gap-1 pl-1 group-data-[collapsible=icon]:hidden ${className}`}
        >
            {notifications > 0 && (
                <span
                    title={`${notifications} unread notification${notifications === 1 ? '' : 's'}`}
                    aria-label={`${notifications} unread notifications`}
                    className="inline-flex h-[18px] min-w-[18px] items-center justify-center gap-0.5 rounded-full bg-red-50 px-1.5 text-[10px] leading-none font-semibold text-red-600 ring-1 ring-red-300 dark:bg-red-950/40 dark:text-red-400 dark:ring-red-800"
                >
                    <Bell className="size-2.5" />
                    {cap(notifications)}
                </span>
            )}
            {todo > 0 && (
                <span
                    title={`${todo} to do`}
                    aria-label={`${todo} to do`}
                    className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-red-600 px-1.5 text-[10px] leading-none font-semibold text-white"
                >
                    {cap(todo)}
                </span>
            )}
        </span>
    );
}

/** Small red dot shown on the icon when the sidebar is collapsed to icons. */
export function NavDot({ href }: { href: Parameters<typeof toUrl>[0] }) {
    const entry = useSidebarCounts()[toUrl(href)];

    if (!entry) {
        return null;
    }

    return (
        <span
            aria-hidden
            className="pointer-events-none absolute top-1.5 right-1.5 hidden size-1.5 rounded-full bg-red-600 group-data-[collapsible=icon]:block"
        />
    );
}

type Flagged = { needs_attention?: boolean; attention_reason?: string | null } | null | undefined;

/** Marker class for a <tr> that needs attention; the red styling is in app.css (.attention-row). */
export function attentionRow(row: Flagged): string {
    return row?.needs_attention
        ? 'attention-row'
        : '';
}

/** Tooltip text explaining why the row is highlighted. */
export function attentionTitle(row: Flagged): string | undefined {
    return row?.needs_attention ? (row.attention_reason ?? 'Needs attention') : undefined;
}

/** Small red chip with the reason, for inside a cell. */
export function AttentionChip({ row }: { row: Flagged }) {
    if (!row?.needs_attention) {
        return null;
    }

    return (
        <span className="ml-2 inline-flex items-center rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-semibold text-red-700 dark:bg-red-950/50 dark:text-red-300">
            {row.attention_reason ?? 'Needs attention'}
        </span>
    );
}
