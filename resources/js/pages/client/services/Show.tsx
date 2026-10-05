import { Head, Link } from "@inertiajs/react";
import { ArrowLeft } from "lucide-react";
import { route } from "ziggy-js";
import type { CommentMap, OrderScope } from "@/components/client/order-comments";
import {
  ClientDocumentsCard,
  StaffDocumentsCard,
  type DocumentRequestItem,
  type OrderDocument,
  type RequiredDocument,
} from "@/components/client/order-documents-card";
import OrderIntakeCard, { type IntakeRow } from "@/components/client/order-intake-card";
import { StatusIcon } from "@/components/client/status-icon";
import OrderPaymentCard, { type PaymentInfo, type PaymentRecord } from "@/components/client/order-payment-card";
import { formatDate, formatNaira, stageLabel, statusLabel } from "@/lib/order-status";

// Shapes come from Client\ServiceOrderController::show() — explicit
// arrays, not the raw model.
type Order = {
  id: number;
  reference: string;
  status: string;
  sub_status: string | null;
  amount: number | string | null;
  paid: boolean;
  notes: string | null;
  created_at: string;
  service: { id: number; name: string } | null;
  engagement: { id: number; reference: string } | null;
  advisor: string | null;
};

type Props = {
  order: Order;
  intake: IntakeRow[];
  payment: PaymentInfo;
  payments: PaymentRecord[];
  documents: OrderDocument[];
  // False once the order is completed/cancelled — the page goes read-only
  // for answers and uploads (comments stay open).
  can_edit: boolean;
  // Answers lock on their own: a bundled service's answers belong to the
  // package order, whose status can differ from this service's.
  can_edit_answers: boolean;
  // Whose threads/answers this page shows — the package order for a
  // service bundled in one, else this order.
  comment_thread: { scope: OrderScope; order_id: number };
  // Set when the responses below belong to a package order.
  answers_order: { id: number; reference: string } | null;
  required_documents: RequiredDocument[];
  // Documents the advisor has asked for on this order (open requests).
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

export default function Show({
  order,
  intake,
  payment,
  payments,
  documents,
  can_edit,
  can_edit_answers,
  comment_thread,
  answers_order,
  required_documents,
  document_requests = [],
  comments,
}: Props) {
  return (
    <>
      <Head title={`Service Order — ${order.reference}`} />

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
          <div className="mb-3 md:mb-6 flex items-start justify-between gap-3">
            <div>
              <h1 className="font-serif text-base font-bold text-[#0A1F1C] md:text-xl">{order.service?.name ?? order.reference}</h1>
              <p className="mt-0.5 text-[12.5px] text-[#0A1F1C]/75 md:text-[14px]">
                {order.reference} · Requested {formatDate(order.created_at)}
              </p>
            </div>
            <StatusIcon status={order.status} />
          </div>

          <div className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-[#0A1F1C]/15 pt-4 md:gap-6 md:pt-6 sm:grid-cols-3">
            <Field label="Amount">{order.amount == null ? "Awaiting quote" : formatNaira(order.amount)}</Field>
            <Field label="Advisor">{order.advisor || "Not yet assigned"}</Field>
            <Field label="Stage">{order.sub_status ? stageLabel(order.sub_status) : statusLabel(order.status)}</Field>
            <Field label="Engagement">
              {order.engagement ? (
                <Link
                  href={route("portal.business-registration.show", order.engagement.id)}
                  className="font-semibold text-[#373461] hover:underline"
                >
                  {order.engagement.reference}
                </Link>
              ) : (
                "Standalone"
              )}
            </Field>
          </div>
        </section>

        <OrderPaymentCard payableType="service-order" payableId={order.id} payment={payment} payments={payments} />

        {/* Order notes now live in "Your responses" (as "Additional
            notes") so the client can edit them with their answers. */}
        {answers_order && (
          <p className="text-[13.5px] text-[#0A1F1C]/75">
            These responses were given for the whole order{" "}
            <Link
              href={route("portal.business-registration.show", answers_order.id)}
              className="font-semibold text-[#373461] hover:underline"
            >
              {answers_order.reference}
            </Link>
            , so they're the same for every service in it.
          </p>
        )}
        <OrderIntakeCard
          intake={intake}
          orderId={comment_thread.order_id}
          scope={comment_thread.scope}
          canEdit={can_edit_answers}
          comments={comments}
        />

        <StaffDocumentsCard
          documents={documents}
          orderId={order.id}
          comments={comments}
          commentOrderId={comment_thread.order_id}
          commentScope={comment_thread.scope}
        />

        <ClientDocumentsCard
          documents={documents}
          orderId={order.id}
          requiredDocuments={required_documents}
          requests={document_requests}
          canEdit={can_edit}
          comments={comments}
          commentOrderId={comment_thread.order_id}
          commentScope={comment_thread.scope}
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
