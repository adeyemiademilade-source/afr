import { AlertTriangle, Bell, Briefcase, CalendarClock, FilePlus2, FileCheck2, Inbox, MessageCircle, Package, PhoneCall, Receipt, ShieldCheck, Wallet, LifeBuoy } from 'lucide-react';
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
    verification_notes?: string | null;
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
    compliance_obligation_attention: (d) => `Obligation ${d.reference} (${d.obligation_type}) needs review`,
    order_status_changed: (d) => `${d.label} ${d.reference} is now ${d.new_status}`,
    payment_confirmed: (d) => `Payment ${d.reference} confirmed`,
    client_onboarded: () => 'Your client account is ready — you can change your password under Settings → Security',
    client_invoice: (d) => `Invoice ${d.reference} for ₦${Number(d.total).toLocaleString()} is ready to pay`,
    document_status_changed: (d) => `Document ${d.reference} ${d.status}`,
    guest_message_received: (d) => `${d.name}: ${d.preview}`,
    job_assignment_assigned: (d) => `New job assigned: ${d.label}`,
    job_assignment_status_changed: (d) => `${d.label} is now ${d.new_status}`,
    job_assignment_terms_updated: (d) => `${d.label}: scope or due date was updated`,
    vendor_verification_status_changed: (d) =>
        d.status === 'pending'
            ? 'Your registration was received and is pending review'
            : d.status === 'under_review'
              ? 'Your registration is under review'
              : d.status === 'rejected'
                ? `Your profile needs changes${d.verification_notes ? `: ${d.verification_notes}` : ''}`
                : d.status === 'suspended'
                  ? 'Your vendor profile has been suspended'
                  : 'Your vendor profile is active — you can now receive assignments',
    vendor_profile_submitted: (d) => `${d.name} submitted their vendor profile for review`,
    vendor_screening_approved: () => 'Your documents are verified — please accept the partnership agreement',
    vendor_agreement_accepted: (d) => `${d.name} accepted the partnership agreement and is ready to activate`,
    job_assignment_response: (d) => d.headline,
    quote_request_submitted: (d) => `${d.name} requested a custom quote (${d.reference})`,
    service_order_unpaid: (d) => `New order ${d.reference} (${d.label}) awaiting payment`,
    engagement_sla_at_risk: (d) => `Engagement ${d.reference} is ${d.status === 'breached' ? 'SLA breached' : 'at risk of missing SLA'}`,
    order_comment: (d) => `${d.author ?? 'Someone'} commented on ${d.label} (${d.reference}): ${d.preview}`,
    call_booking_assigned: (d) => `Call assigned: ${d.name} (${d.reference})`,
    advisor_work_assigned: (d) => `New ${d.kind ?? 'case'} assigned to you: ${d.label ?? ''} (${d.reference})${d.client ? ` for ${d.client}` : ''}`,
    client_document_received: (d) => `${d.client ?? 'A client'} ${d.event ?? 'uploaded'} a document on ${d.target}: ${d.filename}`,
    case_message_posted: (d) => `${d.author} wrote on ${d.reference}: ${d.preview}`,
    client_message_received: (d) => `${d.name}${d.case ? ` (${d.case})` : ''}: ${d.preview}`,
    documents_requested: (d) => `${d.headline} (${d.reference})`,
    service_order_status_changed: (d) => `${d.label} ${d.reference} is now ${d.status_label ?? d.new_status}`,
    ticket_activity: (d) =>
        d.event === 'created'
            ? `New ticket ${d.reference}: ${d.subject}`
            : d.event === 'status'
              ? `Ticket ${d.reference} is now ${d.status_label}`
              : d.event === 'assigned'
                ? `Ticket ${d.reference} was assigned to you`
                : `${d.author ?? 'Someone'} replied on ${d.reference}: ${d.preview ?? ''}`,
    cac_wallet_low: (d) =>
        `${d.label} wallet is ${Number(d.balance) <= 0 ? 'empty' : 'running low'} (₦${Number(d.balance).toLocaleString()} left)`,
};

const ICON: Record<string, ComponentType<{ size?: number; className?: string }>> = {
    compliance_obligation_due: CalendarClock,
    compliance_obligation_attention: CalendarClock,
    order_status_changed: Package,
    payment_confirmed: Wallet,
    client_onboarded: ShieldCheck,
    client_invoice: Receipt,
    document_status_changed: FileCheck2,
    guest_message_received: MessageCircle,
    job_assignment_assigned: Briefcase,
    job_assignment_status_changed: Briefcase,
    job_assignment_terms_updated: Briefcase,
    vendor_verification_status_changed: ShieldCheck,
    vendor_profile_submitted: ShieldCheck,
    vendor_screening_approved: ShieldCheck,
    vendor_agreement_accepted: ShieldCheck,
    job_assignment_response: Briefcase,
    quote_request_submitted: Inbox,
    service_order_unpaid: Receipt,
    engagement_sla_at_risk: AlertTriangle,
    order_comment: MessageCircle,
    call_booking_assigned: PhoneCall,
    advisor_work_assigned: Briefcase,
    client_document_received: FilePlus2,
    client_message_received: MessageCircle,
    case_message_posted: MessageCircle,
    service_order_status_changed: Package,
    documents_requested: FilePlus2,
    ticket_activity: LifeBuoy,
    cac_wallet_low: Wallet,
};

export function describeNotification(notification: AppNotification): string {
    return DESCRIBE[notification.data.type]?.(notification.data) ?? 'New notification';
}

/**
 * Where clicking a notification should take you, when its payload carries a
 * link (the advisor ones do). Same-site paths only — never follow a payload
 * URL off the site.
 */
export function notificationUrl(notification: AppNotification): string | null {
    const raw = notification.data.url;

    if (typeof raw !== 'string') return null;

    try {
        const parsed = new URL(raw, window.location.origin);

        return parsed.origin === window.location.origin ? parsed.pathname + parsed.search : null;
    } catch {
        return null;
    }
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