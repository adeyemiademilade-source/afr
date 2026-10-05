import { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import axios from 'axios';
import { Check, Loader2 } from 'lucide-react';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';
import { cn } from '@/lib/utils';
import { describeNotification, notificationIcon, notificationUrl, timeAgo, type AppNotification } from '@/lib/notifications';

type PaginationLink = {
    url: string | null;
    label: string;
    active: boolean;
};

type Paginated<T> = {
    data: T[];
    links: PaginationLink[];
    current_page: number;
    last_page: number;
    total: number;
};

type Props = {
    notifications: Paginated<AppNotification>;
    unreadCount: number;
    filters: { filter: 'all' | 'unread' };
};

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Notifications', href: '/notifications' }];

export default function NotificationsIndex({ notifications, unreadCount, filters }: Props) {
    const [items, setItems] = useState(notifications.data);
    const [unread, setUnread] = useState(unreadCount);
    const [markingAll, setMarkingAll] = useState(false);

    const setFilter = (filter: 'all' | 'unread') => {
        router.get('/notifications', filter === 'all' ? {} : { filter }, {
            preserveState: false,
            preserveScroll: true,
        });
    };

    const markAsRead = async (notification: AppNotification) => {
        if (notification.read_at) return;

        setItems((prev) => prev.map((n) => (n.id === notification.id ? { ...n, read_at: new Date().toISOString() } : n)));
        setUnread((c) => Math.max(0, c - 1));

        try {
            await axios.post(`/notifications/${notification.id}/read`);
        } catch {
            router.reload({ only: ['notifications', 'unreadCount'] });
        }
    };

    const markAllAsRead = async () => {
        setMarkingAll(true);
        const now = new Date().toISOString();

        try {
            await axios.post('/notifications/read-all');
            setItems((prev) => prev.map((n) => ({ ...n, read_at: n.read_at ?? now })));
            setUnread(0);
        } catch {
            router.reload({ only: ['notifications', 'unreadCount'] });
        } finally {
            setMarkingAll(false);
        }
    };

    return (
        <>
            <Head title="Notifications" />

            <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 p-6">
                <div className="flex items-center justify-between">
                    <div>
                        <h1 className="text-lg font-semibold text-[#0A1F1C]">Notifications</h1>
                        <p className="text-sm text-[#0A1F1C]/50">
                            {unread > 0 ? `${unread} unread` : 'You\u2019re all caught up'}
                        </p>
                    </div>

                    {unread > 0 && (
                        <button
                            onClick={markAllAsRead}
                            disabled={markingAll}
                            className="flex items-center gap-1.5 rounded-xl border border-[#0A1F1C]/10 bg-white px-3 py-2 text-xs font-medium text-[#373461] transition-colors hover:border-[#373461]/25 disabled:opacity-50"
                        >
                            {markingAll ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />}
                            Mark all read
                        </button>
                    )}
                </div>

                <div className="flex items-center gap-1 rounded-xl border border-[#0A1F1C]/10 bg-[#F7F9F8] p-1 w-fit">
                    <button
                        onClick={() => setFilter('all')}
                        className={cn(
                            'rounded-lg px-3 py-1.5 text-xs font-medium transition-colors',
                            filters.filter === 'all' ? 'bg-white text-[#0A1F1C] shadow-sm' : 'text-[#0A1F1C]/50 hover:text-[#0A1F1C]',
                        )}
                    >
                        All
                    </button>
                    <button
                        onClick={() => setFilter('unread')}
                        className={cn(
                            'rounded-lg px-3 py-1.5 text-xs font-medium transition-colors',
                            filters.filter === 'unread' ? 'bg-white text-[#0A1F1C] shadow-sm' : 'text-[#0A1F1C]/50 hover:text-[#0A1F1C]',
                        )}
                    >
                        Unread
                    </button>
                </div>

                <div className="overflow-hidden rounded-xl border border-[#0A1F1C]/10 bg-white">
                    {items.length === 0 && (
                        <div className="px-4 py-14 text-center text-sm text-[#0A1F1C]/40">
                            {filters.filter === 'unread' ? 'No unread notifications.' : 'No notifications yet.'}
                        </div>
                    )}

                    {items.map((notification) => {
                        const Icon = notificationIcon(notification);

                        return (
                            <button
                                key={notification.id}
                                onClick={() => {
                                    markAsRead(notification);
                                    const url = notificationUrl(notification);
                                    if (url) router.visit(url);
                                }}
                                className={cn(
                                    'flex w-full items-start gap-3 border-b border-[#0A1F1C]/5 px-4 py-3.5 text-left transition-colors last:border-b-0 hover:bg-[#F7F9F8]',
                                    !notification.read_at && 'bg-[#373461]/[0.04]',
                                )}
                            >
                                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F7F9F8] text-[#0A1F1C]/45">
                                    <Icon size={14} />
                                </span>
                                <div className="flex flex-1 flex-col gap-0.5">
                                    <span
                                        className={cn(
                                            'text-[13px] leading-snug text-[#0A1F1C]/80',
                                            !notification.read_at && 'font-medium text-[#0A1F1C]',
                                        )}
                                    >
                                        {describeNotification(notification)}
                                    </span>
                                    <span className="text-[11px] text-[#0A1F1C]/35">{timeAgo(notification.created_at)}</span>
                                </div>
                                {!notification.read_at && <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#373461]" />}
                            </button>
                        );
                    })}
                </div>

                {notifications.last_page > 1 && (
                    <div className="flex items-center justify-center gap-1">
                        {notifications.links.map((link, index) => (
                            <Link
                                key={index}
                                href={link.url ?? '#'}
                                preserveScroll
                                className={cn(
                                    'flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-xs font-medium transition-colors',
                                    link.active ? 'bg-[#373461] text-white' : 'text-[#0A1F1C]/50 hover:bg-[#F7F9F8]',
                                    !link.url && 'pointer-events-none opacity-30',
                                )}
                                dangerouslySetInnerHTML={{ __html: link.label }}
                            />
                        ))}
                    </div>
                )}
            </div>
        </>
    );
}