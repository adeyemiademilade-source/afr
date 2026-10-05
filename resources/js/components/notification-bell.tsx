import { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { Link, router } from '@inertiajs/react';
import { Bell, Check, Loader2 } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from './ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { describeNotification, notificationIcon, notificationUrl, timeAgo, type AppNotification } from '@/lib/notifications';

export function NotificationBell() {
    const [open, setOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const [notifications, setNotifications] = useState<AppNotification[]>([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const pollRef = useRef<ReturnType<typeof setInterval>>();

    const fetchUnreadCount = async () => {
        try {
            const { data } = await axios.get('/notifications/unread-count');
            setUnreadCount(data.count);
        } catch {
            // Badge just skips this refresh cycle.
        }
    };

    const fetchNotifications = async () => {
        setLoading(true);
        try {
            const { data } = await axios.get('/notifications/feed');
            setNotifications(data.notifications);
            setUnreadCount(data.unread_count);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchUnreadCount();
        pollRef.current = setInterval(fetchUnreadCount, 60000);
        return () => clearInterval(pollRef.current);
    }, []);

    const handleOpenChange = (next: boolean) => {
        setOpen(next);
        if (next) fetchNotifications();
    };

    const markAsRead = async (notification: AppNotification) => {
        if (notification.read_at) return;

        setNotifications((prev) =>
            prev.map((n) => (n.id === notification.id ? { ...n, read_at: new Date().toISOString() } : n)),
        );
        setUnreadCount((c) => Math.max(0, c - 1));

        try {
            await axios.post(`/notifications/${notification.id}/read`);
        } catch {
            fetchNotifications();
        }
    };

    const markAllAsRead = async () => {
        const now = new Date().toISOString();
        setNotifications((prev) => prev.map((n) => ({ ...n, read_at: n.read_at ?? now })));
        setUnreadCount(0);

        try {
            await axios.post('/notifications/read-all');
        } catch {
            fetchNotifications();
        }
    };

    return (
        <DropdownMenu open={open} onOpenChange={handleOpenChange}>
            <DropdownMenuTrigger asChild>
                <button className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-[#0A1F1C]/10 bg-white text-[#0A1F1C]/50 hover:border-[#373461]/25 hover:text-[#373461] transition-colors">
                    <Bell size={16} />
                    {unreadCount > 0 && (
                        <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#B3401F] text-[9px] font-bold text-white">
                            {unreadCount > 9 ? '9+' : unreadCount}
                        </span>
                    )}
                </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" side="bottom" className="w-[min(20rem,calc(100vw-1.5rem))] rounded-lg border-none bg-white p-0 md:w-80">
                <div className="flex items-center justify-between border-b border-[#0A1F1C]/10 px-3 py-2.5 md:px-4 md:py-3">
                    <span className="text-[13px] font-semibold text-[#0A1F1C] md:text-sm">Notifications</span>
                    {unreadCount > 0 && (
                        <button
                            onClick={markAllAsRead}
                            className="flex items-center gap-1 text-[11px] font-medium text-[#373461] hover:underline md:text-xs"
                        >
                            <Check size={12} />
                            Mark all read
                        </button>
                    )}
                </div>

                <div className="max-h-[60vh] overflow-y-auto md:max-h-96">
                    {loading && notifications.length === 0 && (
                        <div className="flex items-center justify-center py-8 text-[#0A1F1C]/40">
                            <Loader2 size={16} className="animate-spin" />
                        </div>
                    )}

                    {!loading && notifications.length === 0 && (
                        <div className="px-4 py-8 text-center text-[13px] text-[#0A1F1C]/40 md:text-sm">No notifications yet.</div>
                    )}

                    {notifications.map((notification) => {
                        const Icon = notificationIcon(notification);

                        return (
                            <button
                                key={notification.id}
                                onClick={() => {
                                    markAsRead(notification);
                                    const url = notificationUrl(notification);
                                    if (url) {
                                        setOpen(false);
                                        router.visit(url);
                                    }
                                }}
                                className={cn(
                                    'flex w-full items-start gap-2 border-b border-[#0A1F1C]/5 px-3 py-2.5 text-left md:gap-2.5 md:px-4 md:py-3 transition-colors last:border-b-0 hover:bg-[#F7F9F8]',
                                    !notification.read_at && 'bg-[#373461]/[0.04]',
                                )}
                            >
                                <Icon size={14} className="mt-0.5 shrink-0 text-[#0A1F1C]/35" />
                                <div className="flex flex-1 flex-col gap-0.5">
                                    <span
                                        className={cn(
                                            'text-[12px] leading-snug text-[#0A1F1C]/80 md:text-[13px]',
                                            !notification.read_at && 'font-medium text-[#0A1F1C]',
                                        )}
                                    >
                                        {describeNotification(notification)}
                                    </span>
                                    <span className="text-[10.5px] text-[#0A1F1C]/35 md:text-[11px]">{timeAgo(notification.created_at)}</span>
                                </div>
                                {!notification.read_at && <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#373461]" />}
                            </button>
                        );
                    })}
                </div>

                <Link
                    href="/notifications"
                    className="block border-t border-[#0A1F1C]/10 px-4 py-2 text-center text-[11px] font-medium text-[#373461] hover:underline md:py-2.5 md:text-xs"
                >
                    View all notifications
                </Link>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}