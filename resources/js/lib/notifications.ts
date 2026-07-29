import { Bell, Briefcase, CalendarClock, FileCheck2, MessageCircle, Package, Wallet } from 'lucide-react';
import type { ComponentType } from 'react';

export type NotificationData = {
    type: string;
    reference?: string;
    obligation_type?: string;
    label?: string;
    new_status?: string;
    status?: string;
    name?: string;
    preview?: string;
    [key: string]: unknown;
};

export type AppNotification = {
    id: string;
    type: string;
    data: NotificationData;
    read_at: string | null;
    created_at: string;
};

const DESCRIBE: Record<string, (data: NotificationData) => string> = {
    compliance_obligation_due: (d) => `Obligation ${d.reference}: ${d.obligation_type}`,
    order_status_changed: (d) => `${d.label} ${d.reference} is now ${d.new_status}`,
    payment_confirmed: (d) => `Payment ${d.reference} confirmed`,
    document_status_changed: (d) => `Document ${d.reference} ${d.status}`,
    guest_message_received: (d) => `${d.name}: ${d.preview}`,
    job_assignment_assigned: (d) => `New job assigned: ${d.label}`,
    job_assignment_status_changed: (d) => `${d.label} is now ${d.new_status}`,
};

const ICON: Record<string, ComponentType<{ size?: number; className?: string }>> = {
    compliance_obligation_due: CalendarClock,
    order_status_changed: Package,
    payment_confirmed: Wallet,
    document_status_changed: FileCheck2,
    guest_message_received: MessageCircle,
    job_assignment_assigned: Briefcase,
    job_assignment_status_changed: Briefcase,
};

export function describeNotification(notification: AppNotification): string {
    return DESCRIBE[notification.data.type]?.(notification.data) ?? 'New notification';
}

export function notificationIcon(notification: AppNotification) {
    return ICON[notification.data.type] ?? Bell;
}

export function timeAgo(iso: string): string {
    const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
    if (minutes < 1) return 'just now';
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.round(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.round(hours / 24);
    if (days < 7) return `${days}d ago`;
    return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}