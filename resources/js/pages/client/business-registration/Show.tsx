import { Head, Link } from "@inertiajs/react";
import { route } from "ziggy-js";
import type { CommentMap } from "@/components/client/order-comments";
import {
  ClientDocumentsCard,
  StaffDocumentsCard,
  type DocumentRequestItem,
  type OrderDocument,
} from "@/components/client/order-documents-card";
import OrderIntakeCard, { type IntakeRow } from "@/components/client/order-intake-card";
import { IconLabel, OBLIGATION_ICON, SLA_ICON, StatusIcon, ViewLink } from "@/components/client/status-icon";
import { ArrowLeft, Circle } from "lucide-react";
import OrderPaymentCard, { type PaymentInfo, type PaymentRecord } from "@/components/client/order-payment-card";
import { getRequiredDocuments } from "@/lib/document-requirements";
import { formatDate, formatNaira, humanize, stageLabel, statusLabel, type Tone } from "@/lib/order-status";

const SLA: Record<string, { label: string; tone: Tone }> = {
  on_track: { label: "On track", tone: "green" },
  at_risk: { label: "At risk", tone: "gold" },
  breached: { label: "Breached", tone: "red" },
};

const OBLIGATION_TONE: Record<string, Tone> = {
  upcoming: "blue",
  due_soon: "gold",
  overdue: "red",
  completed: "green",
};

// Shapes come from Client\EngagementController::show() — explicit
// snake_case arrays. (The old page read engagement.serviceOrders and
// .complianceObligations, which Laravel never sends under those names, so
// the filings and obligations sections never rendered.)
type FilingOrder = {
  id: number;
  reference: string;
  name: string;
  status: string;
  sub_status: string | null;
  amount: number | string | null;
  paid: boolean;
  refunded?: boolean;
  documents_required: number;
  documents_uploaded: number;
};

type Engagement = {
  id: number;
  reference: string;
  status: string;
  sla_status: string;
  amount: number | string;
  paid: boolean;
  notes: string | null;
  created_at: string;
  documents_required: number;
  documents_uploaded: number;
  package: { id: number; name: string; service_type: string | null };
  // False for branding / domain packages, which share this page but
  // aren't CAC-style registrations — drives the wording and whether the
  // registration document checklist stand-in is used.
  is_registration: boolean;
  advisor: string | null;
  required_documents: { type: string; label: string; required?: boolean }[];
  service_orders: FilingOrder[];
  compliance_obligations: { id: number; label: string; due_date: string | null; status: string }[];
};

type Props = {
  engagement: Engagement;
  intake: IntakeRow[];
  payment: PaymentInfo;
  payments: PaymentRecord[];
  documents: OrderDocument[];
  // False once every filing is completed/cancelled — answers and uploads
  // lock (comments stay open).
  can_edit: boolean;
  // Documents the advisor has asked for on the case or its filings (open requests).
  document_requests: DocumentRequestItem[];
  // "answer:{key}" / "document:{id}" => comment thread.
  comments: CommentMap;
};

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-[12px] uppercase tracking-wide text-[#0A1F1C]/65">{label}</div>
      <div className="mt-0.5 text-[13.5px] text-[#0A1F1C] md:mt-1 md:text-[15px]">{children ?? "—"}</div>
    </div>
  );
}

function filingPayment(order: FilingOrder): string {
  if (order.refunded) return "Refunded";
  if (order.paid) return "Paid";
  if (order.status === "cancelled") return "Cancelled";
  if (order.amount == null) return "Awaiting quote";
  return `${formatNaira(order.amount)} due`;
}

export default function Show({ engagement, intake, payment, payments, documents, can_edit, document_requests = [], comments }: Props) {
  const sla = SLA[engagement.sla_status] ?? { label: humanize(engagement.sla_status), tone: "gray" as Tone };

  // The order's own required-document list (the package's ServiceType
  // schema — the same slots the wizard collected against). The
  // keyword-matching stand-in is only a fallback for a registration
  // package with no schema — it lists CAC documents (means of ID,
  // director details…), so a branding or domain package without a schema
  // gets no checklist rather than the wrong one.
  const requiredDocuments =
    engagement.required_documents.length > 0
      ? engagement.required_documents
      : engagement.is_registration
        ? getRequiredDocuments(engagement.package.name)
        : [];

  const documentsTotal = engagement.documents_required || requiredDocuments.length;

  // What a bundled service is called on this page.
  const servicesHeading = engagement.is_registration ? "Filings in this order" : "Services in this order";

  return (
    <>
      <Head title={`Order — ${engagement.package.name}`} />

      <div className="mb-4">
        <Link
          href={route("portal.services.index")}
          className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#0A1F1C]/75 hover:text-[#0A1F1C] md:text-[14px]"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          Back to my orders
        </Link>
      </div>

      <div className="space-y-4">
        <section className="rounded-2xl border border-[#0A1F1C]/15 bg-white shadow-sm shadow-[#373461]/10 p-4 md:p-6">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-2 md:mb-6 md:gap-3">
            <div>
              <h1 className="font-serif text-base font-bold text-[#0A1F1C] md:text-xl">{engagement.package.name}</h1>
              <p className="mt-0.5 text-[12.5px] text-[#0A1F1C]/75 md:text-[14px]">
                {engagement.reference} · Requested {formatDate(engagement.created_at)}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <IconLabel icon={SLA_ICON[engagement.sla_status] ?? Circle} label={sla.label} tone={sla.tone} />
              <StatusIcon status={engagement.status} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-[#0A1F1C]/15 pt-4 md:gap-6 md:pt-6 sm:grid-cols-3">
            <Field label="Total">{formatNaira(engagement.amount)}</Field>
            <Field label="Advisor">{engagement.advisor || "Not yet assigned"}</Field>
            <Field label="Documents">
              {documentsTotal > 0
                ? `${engagement.documents_uploaded} / ${documentsTotal} uploaded`
                : `${engagement.documents_uploaded} uploaded`}
            </Field>
          </div>
        </section>

        <OrderPaymentCard payableType="engagement" payableId={engagement.id} payment={payment} payments={payments} />

        {engagement.service_orders.length > 0 && (
          <section className="rounded-2xl border border-[#0A1F1C]/15 bg-white shadow-sm shadow-[#373461]/10 p-4 md:p-6">
            <h2 className="mb-3 text-[13.5px] font-semibold text-[#0A1F1C] md:mb-4 md:text-[14px]">{servicesHeading}</h2>
            <ul className="space-y-3">
              {engagement.service_orders.map((so) => (
                <li
                  key={so.id}
                  className="flex flex-col gap-2 border-b border-[#0A1F1C]/15 pb-3 last:border-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-semibold text-[#0A1F1C] md:text-[14.5px]">{so.name}</p>
                    <p className="text-[12px] text-[#0A1F1C]/75 md:text-[13px]">
                      {so.sub_status ? stageLabel(so.sub_status) : statusLabel(so.status)} · {filingPayment(so)}
                      {so.documents_uploaded > 0 &&
                        ` · ${so.documents_uploaded} document${so.documents_uploaded === 1 ? "" : "s"}`}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 sm:shrink-0">
                    <StatusIcon status={so.status} />
                    <ViewLink href={route("portal.services.show", so.id)} label={`View ${so.name}`} />
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Order notes live in "Your responses" (as "Additional notes")
            so the client can edit them with their answers. */}
        <OrderIntakeCard intake={intake} orderId={engagement.id} canEdit={can_edit} comments={comments} scope="engagement" />

        {engagement.compliance_obligations.length > 0 && (
          <section className="rounded-2xl border border-[#0A1F1C]/15 bg-white shadow-sm shadow-[#373461]/10 p-4 md:p-6">
            <h2 className="mb-3 text-[13.5px] font-semibold text-[#0A1F1C] md:mb-4 md:text-[14px]">Compliance obligations</h2>
            <ul className="space-y-2">
              {engagement.compliance_obligations.map((o) => (
                <li key={o.id} className="flex flex-col gap-1 text-[13.5px] text-[#0A1F1C] sm:flex-row sm:items-center sm:justify-between sm:gap-3 md:text-[14.5px]">
                  <span>
                    {o.label}
                    {o.due_date && <span className="text-[#0A1F1C]/75"> — due {formatDate(o.due_date)}</span>}
                  </span>
                  <IconLabel icon={OBLIGATION_ICON[o.status] ?? Circle} label={humanize(o.status)} tone={OBLIGATION_TONE[o.status]} />
                </li>
              ))}
            </ul>
          </section>
        )}

        <StaffDocumentsCard documents={documents} orderId={engagement.id} comments={comments} scope="engagement" />

        <ClientDocumentsCard
          documents={documents}
          orderId={engagement.id}
          requiredDocuments={requiredDocuments}
          requests={document_requests}
          canEdit={can_edit}
          comments={comments}
          scope="engagement"
        />
      </div>
    </>
  );
}

Show.layout = {
  breadcrumbs: [
    { title: "My orders", href: "/portal/services/orders" },
    { title: "Order details", href: "#" },
  ],
};
