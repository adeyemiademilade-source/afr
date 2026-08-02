import { Head, Link, usePage } from '@inertiajs/react';
import { getRequiredDocuments } from '@/lib/document-requirements';
import DocumentUploader from '@/components/client/document-uploader';

// ASSUMPTION: no client-portal layout component has been confirmed yet
// (per handoff item #8 — "no layout was shared"). This page does NOT
// wrap itself in one for now; once a layout exists, wrap the returned
// JSX in it the same way every other client page will need to.

// ASSUMPTION: status/sla_status enums confirmed from
// Admin\EngagementController::update()'s validation rules — the client
// controller doesn't re-declare them, so borrowing from there.
const STATUS_LABELS: Record<string, string> = {
    draft: 'Draft',
    pending_payment: 'Pending payment',
    payment_received: 'Payment received',
    documents_requested: 'Documents requested',
    documents_received: 'Documents received',
    cac_submitted: 'Submitted to CAC',
    cac_processing: 'Processing at CAC',
    cac_approved: 'Approved',
    cac_rejected: 'Rejected by CAC',
    completed: 'Completed',
    cancelled: 'Cancelled',
};

const SLA_LABELS: Record<string, { label: string; className: string }> = {
    on_track: { label: 'On track', className: 'text-green-700 bg-green-50' },
    at_risk: { label: 'At risk', className: 'text-amber-700 bg-amber-50' },
    breached: { label: 'Breached', className: 'text-red-700 bg-red-50' },
};

// Matches the real Document model's fillable columns (no file_url —
// Document has no URL accessor, only file_path, which isn't safe to
// expose directly; a download route would need to be added, same as
// the admin-side "no way to view/download" gap noted in the handoff).
interface EngagementDocument {
    id: number;
    type: string;
    status: 'pending' | 'approved' | 'rejected';
    rejection_reason?: string | null;
    original_filename?: string;
    created_at: string;
}

// ASSUMPTION: shape of Payment not confirmed anywhere yet — kept minimal
// and defensive. Confirm against the real Payment model when available.
interface EngagementPayment {
    id: number;
    amount: number;
    status: string;
    created_at: string;
    invoice_url?: string;
}

// ASSUMPTION: complianceObligations relation appeared for the first time
// in this controller — shape entirely unknown, rendered defensively as a
// generic list rather than assuming specific fields beyond a label/date.
interface ComplianceObligation {
    id: number;
    label?: string;
    name?: string;
    due_date?: string;
}

interface Engagement {
    id: number;
    status: string;
    sla_status: string;
    amount: number;
    paid: boolean;
    notes: string | null;
    documents_required: number;
    documents_uploaded: number;
    package: {
        id: number;
        name: string;
        service_type: string;
        price: number;
        billing_cycle?: string;
    };
    advisor?: {
        id: number;
        user?: { name: string };
    } | null;
    documents: EngagementDocument[];
    payments: EngagementPayment[];
    complianceObligations?: ComplianceObligation[];
}

export default function Show() {
    const { engagement } = usePage<{ engagement: Engagement }>().props;

    const sla = SLA_LABELS[engagement.sla_status] ?? {
        label: engagement.sla_status,
        className: 'text-gray-700 bg-gray-100',
    };

    const requiredDocuments = getRequiredDocuments(engagement.package.name);
    const latestPayment = engagement.payments?.[0];

    return (
        <>
            <Head title={`Order — ${engagement.package.name}`} />

            <div className="mx-auto max-w-3xl space-y-6 p-6">
                <div>
                    <Link href={route('portal.business-registration.index')} className="text-sm text-gray-500 hover:underline">
                        &larr; Back to your registration orders
                    </Link>
                </div>

                <div className="flex items-start justify-between">
                    <div>
                        <h1 className="text-xl font-semibold">{engagement.package.name}</h1>
                        <p className="text-sm text-gray-500">
                            {STATUS_LABELS[engagement.status] ?? engagement.status}
                        </p>
                    </div>
                    <span className={`rounded-full px-3 py-1 text-xs font-medium ${sla.className}`}>
                        {sla.label}
                    </span>
                </div>

                {engagement.notes && (
                    <div className="rounded-lg border p-4 text-sm text-gray-700">
                        <p className="mb-1 font-medium text-gray-900">Notes</p>
                        <p>{engagement.notes}</p>
                    </div>
                )}

                <div className="rounded-lg border p-4">
                    <p className="mb-2 font-medium text-gray-900">Advisor</p>
                    <p className="text-sm text-gray-600">
                        {engagement.advisor?.user?.name ?? 'Not yet assigned'}
                    </p>
                </div>

                <div className="rounded-lg border p-4">
                    <div className="mb-2 flex items-center justify-between">
                        <p className="font-medium text-gray-900">Payment</p>
                        <span className="text-sm text-gray-500">
                            {engagement.paid ? 'Paid' : 'Unpaid'}
                        </span>
                    </div>
                    <p className="text-sm text-gray-600">
                        Amount due: ₦{Number(engagement.amount).toLocaleString()}
                    </p>
                    {latestPayment?.invoice_url && (
                        <a
                            href={latestPayment.invoice_url}
                            className="mt-2 inline-block text-sm text-blue-600 hover:underline"
                        >
                            Download invoice
                        </a>
                    )}
                    {/* ASSUMPTION: no confirmed "pay now" route for engagements
                        exists yet — this section only surfaces status + invoice
                        link for now rather than guessing at a payment action. */}
                </div>

                {engagement.complianceObligations && engagement.complianceObligations.length > 0 && (
                    <div className="rounded-lg border p-4">
                        <p className="mb-2 font-medium text-gray-900">Compliance obligations</p>
                        <ul className="space-y-1 text-sm text-gray-600">
                            {engagement.complianceObligations.map((o) => (
                                <li key={o.id}>
                                    {o.label ?? o.name ?? `Obligation #${o.id}`}
                                    {o.due_date ? ` — due ${o.due_date}` : ''}
                                </li>
                            ))}
                        </ul>
                    </div>
                )}

                <div className="rounded-lg border p-4">
                    <div className="mb-3 flex items-center justify-between">
                        <p className="font-medium text-gray-900">Documents</p>
                        <span className="text-sm text-gray-500">
                            {engagement.documents_uploaded} / {engagement.documents_required || requiredDocuments.length} uploaded
                        </span>
                    </div>

                    {/* ASSUMPTION: DocumentUploader's exact prop names haven't
                        been confirmed against its real source — inferring
                        engagementId + requiredDocuments + existingDocuments
                        from its described behavior in the handoff. Check
                        the actual component signature and adjust. */}
                    <DocumentUploader
                        engagementId={engagement.id}
                        requiredDocuments={requiredDocuments}
                        existingDocuments={engagement.documents}
                    />
                </div>
            </div>
        </>
    );
}