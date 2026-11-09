import { attentionRow, attentionTitle } from "@/components/attention";
import { Head, Link, usePage } from "@inertiajs/react";
import Pagination from "@/components/admin/pagination";
import ResponsiveTable, { RowMenu } from "@/components/responsive-table";
import { PayNowButton, type PayableType } from "@/components/client/order-payment-card";
import { StatusIcon, ViewLink } from "@/components/client/status-icon";
import { formatNaira, stageLabel, statusLabel } from "@/lib/order-status";
import { ChevronRight, ChevronsDownUp, ChevronsUpDown, Plus } from "lucide-react";
import { useState } from "react";
import { route } from "ziggy-js";

// One service under an order — see ServiceOrderController::serviceSummary().
type ServiceLine = {
  id: number;
  name: string;
  status: string;
  sub_status: string | null;
  amount: number | string | null;
  paid: boolean;
  refunded?: boolean;
  documents_uploaded: number;
};

type Order = {
  needs_attention?: boolean;
  attention_reason?: string | null;
  key: string;
  type: "business_registration" | "service_order";
  // Package (engagement) rows only: false for branding / domain packages,
  // which share the registration row shape but aren't registrations.
  is_registration?: boolean;
  reference: string;
  title: string;
  documents: string | null;
  amount: number | null;
  paid: boolean;
  // The payment that settled this order was refunded — reads "Refunded", not "Unpaid".
  refunded?: boolean;
  status: string;
  services?: ServiceLine[];
  show_route: string;
  show_id: number;
  // Set when the order is paid but the intake page was never completed.
  intake_url?: string | null;
  // What the Payment cell may offer — decided server-side by
  // App\Support\OrderPaymentState, not re-derived from paid/amount here.
  payable_type: PayableType;
  payable_id: number;
  payment: { state: string; can_pay: boolean; last_failed: boolean };
};

function PaymentCell({ order }: { order: Order }) {
  const state = order.payment?.state;

  if (order.refunded || state === "refunded") {
    return <span className="text-[12px] font-semibold text-[#0A1F1C]/60">Refunded</span>;
  }
  if (order.paid || state === "paid") {
    return <span className="text-[12px] font-semibold text-[#373461]">Paid</span>;
  }
  if (state === "cancelled") {
    return <span className="text-[12px] text-[#0A1F1C]/30">—</span>;
  }
  if (state === "awaiting_quote" || order.amount == null) {
    return <span className="text-[12px] font-semibold text-[#8A6D1D]">Awaiting quote</span>;
  }
  if (state === "awaiting_confirmation") {
    return <span className="text-[12px] font-semibold text-[#8A6D1D]">Awaiting confirmation</span>;
  }

  // payable, or a card payment that was started and never finished.
  const retry = state === "processing" || order.payment?.last_failed;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-[12px] font-semibold text-[#B3401F]">{formatNaira(order.amount)} due</span>
      <PayNowButton
        payableType={order.payable_type}
        payableId={order.payable_id}
        label={retry ? "Retry payment" : "Pay now"}
        className="px-2.5 py-1 text-[11.5px] md:px-3 md:text-[12px]"
      />
    </div>
  );
}

function serviceLinePayment(service: ServiceLine): string {
  if (service.refunded) return "Refunded";
  if (service.paid) return "Paid";
  if (service.status === "cancelled") return "Cancelled";
  if (service.amount == null) return "Awaiting quote";
  return `${formatNaira(service.amount)} due`;
}

/**
 * The accordion body under an order row: every service in the order with
 * where it's at. Read-only — payment and the full detail stay on the row
 * and the order's own page.
 */
function ServiceList({ id, services }: { id: string; services: ServiceLine[] }) {
  if (services.length === 0) {
    return (
      <div id={id} className="px-4 py-3 text-[12.5px] text-[#0A1F1C]/50">
        No services on this order yet.
      </div>
    );
  }

  return (
    <ul id={id} className="divide-y divide-[#0A1F1C]/10">
      {services.map((s) => {
        // The stage when there is one (it's what the label shows), else
        // the coarse status.
        const statusKey = s.sub_status ?? s.status;
        const stage = s.sub_status ? stageLabel(s.sub_status) : statusLabel(s.status);

        return (
          <li key={s.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-2.5 pl-12 pr-4">
            <div className="min-w-0">
              <p className="break-words text-[14px] font-semibold text-[#0A1F1C]">{s.name}</p>
              <p className="text-[11.5px] text-[#0A1F1C]/50">
                {serviceLinePayment(s)}
                {s.documents_uploaded > 0 &&
                  ` · ${s.documents_uploaded} document${s.documents_uploaded === 1 ? "" : "s"}`}
              </p>
            </div>
            <div className="flex items-center gap-4">
              <StatusIcon status={statusKey} label={stage} />
              {/* s.id is the service order's id — each service opens its own
                  order page, same one the standalone rows' View goes to. */}
              <ViewLink href={route("portal.services.show", s.id)} label={`View ${s.name}`} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

type PendingInvoice = { reference: string; total: number; expires_at: string | null; url: string };

export default function Index({ orders, pending_invoices = [] }: { orders: any; pending_invoices?: PendingInvoice[] }) {
  const { errors } = usePage().props as { errors?: Record<string, string> };
  // Which rows are open — every order starts collapsed.
  const [open, setOpen] = useState<Set<string>>(new Set());

  const toggle = (key: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const pageKeys: string[] = orders.data.map((o: Order) => o.key);
  const allOpen = pageKeys.length > 0 && pageKeys.every((k) => open.has(k));
  const toggleAll = () => setOpen(allOpen ? new Set() : new Set(pageKeys));

  return (
    <>
      <Head title="My Orders" />

      <div className="mb-3 flex items-center justify-between gap-3 md:mb-4">
        <div>
          <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">My Orders</h1>
          <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">Every service order you've placed, in one place.</p>
        </div>
        <Link
          href={route("portal.services.browse")}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#373461] px-3 py-1.5 text-[12.5px] font-semibold text-white md:px-4 md:py-2 md:text-[13.5px]"
        >
          <Plus className="h-3.5 w-3.5 shrink-0 md:h-4 md:w-4" aria-hidden="true" />
          New order
        </Link>
      </div>

      {/* A refused payment (e.g. already paid in another tab) bounces
          back here with errors.payment. */}
      {errors?.payment && (
        <p className="mb-4 rounded-lg bg-[#FBEEE9] px-3 py-2 text-[12.5px] text-[#B3401F]">{errors.payment}</p>
      )}

      {/* Invoices we've sent for a quote request and that are waiting to be paid. */}
      {pending_invoices.length > 0 && (
        <div className="mb-4 space-y-2">
          {pending_invoices.map((invoice) => (
            <div
              key={invoice.reference}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#373461]/20 bg-[#373461]/5 px-3 py-2.5"
            >
              <p className="text-[12.5px] text-[#0A1F1C] md:text-[13px]">
                <span className="font-semibold">Invoice {invoice.reference}</span> for {formatNaira(invoice.total)} is waiting for payment
                {invoice.expires_at ? ` (valid until ${invoice.expires_at})` : ""}.
              </p>
              <a
                href={invoice.url}
                className="inline-flex shrink-0 items-center rounded-lg bg-[#373461] px-3 py-1.5 text-[12px] font-semibold text-white md:text-[12.5px]"
              >
                View &amp; pay
              </a>
            </div>
          ))}
        </div>
      )}

      {pageKeys.length > 0 && (
        <div className="mb-2 flex justify-end">
          <button
            type="button"
            onClick={toggleAll}
            className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-[#373461] hover:underline md:text-[12px]"
          >
            {allOpen ? (
              <ChevronsDownUp className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <ChevronsUpDown className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            {allOpen ? "Collapse all" : "Expand all"}
          </button>
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white">
        <ResponsiveTable>
          <thead className="border-b border-[#0A1F1C]/8 bg-[#0A1F1C]/[0.02] text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">
            <tr>
              <th className="px-4 py-3">Reference</th>
              <th className="px-4 py-3">Order</th>
              <th className="px-4 py-3">Documents</th>
              <th className="px-4 py-3">Payment</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          {orders.data.map((o: Order) => {
            const isOpen = open.has(o.key);
            const panelId = `services-${o.key}`;
            const services = o.services ?? [];

            return (
              <tbody key={o.key} className="border-b border-[#0A1F1C]/6 last:border-0">
                <tr title={attentionTitle(o)} className={attentionRow(o)}>
                  <td data-cell="title" className="px-4 py-3 font-medium">
                    <div className="flex items-center gap-1.5">
                      {/* The chevron opens the services under this order... */}
                      <button
                        type="button"
                        onClick={() => toggle(o.key)}
                        aria-expanded={isOpen}
                        aria-controls={isOpen ? panelId : undefined}
                        aria-label={`${isOpen ? "Hide" : "Show"} services in ${o.reference}`}
                        className="hidden shrink-0 rounded p-0.5 text-[#0A1F1C]/40 hover:bg-[#0A1F1C]/5 hover:text-[#373461] md:block"
                      >
                        <ChevronRight
                          className={`h-4 w-4 transition-transform ${isOpen ? "rotate-90" : ""}`}
                          aria-hidden="true"
                        />
                      </button>
                      {/* ...the reference itself opens the order's page. */}
                      <Link
                        href={route(o.show_route, o.show_id)}
                        className="font-semibold text-[#373461] hover:underline"
                        title={`View ${o.reference}`}
                      >
                        {o.reference}
                      </Link>
                    </div>
                    {o.intake_url && (
                      <Link
                        href={o.intake_url}
                        className="mt-1 inline-block text-[12px] font-semibold text-[#B3401F] hover:underline"
                      >
                        Complete your details
                      </Link>
                    )}
                  </td>
                  <td data-cell="meta" data-label="Order" className="px-4 py-3">
                    {o.title}
                    {o.type === "business_registration" && (
                      <span className="ml-2 rounded-full bg-[#0A1F1C]/[0.04] px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-wide text-[#0A1F1C]/40">
                        {o.is_registration === false ? "Package" : "Registration"}
                      </span>
                    )}
                  </td>
                  <td data-cell="meta" data-label="Documents" className="px-4 py-3">{o.documents ?? "—"}</td>
                  <td data-cell="meta" data-label="Payment" className="px-4 py-3">
                    <PaymentCell order={o} />
                  </td>
                  <td data-cell="status" className="px-4 py-3">
                    <StatusIcon status={o.status} label={o.status.replace(/_/g, " ")} />
                  </td>
                  <td data-cell="actions" className="px-4 py-3 text-right">
                    <div className="hidden md:block">
                      <ViewLink href={route(o.show_route, o.show_id)} label={`View ${o.reference}`} />
                    </div>
                    {/* Phones: View and the services toggle both live in the "⋯" menu. */}
                    <RowMenu
                      label={`Actions for ${o.reference}`}
                      actions={[
                        { label: "View", href: route(o.show_route, o.show_id) },
                        ...(o.intake_url ? [{ label: "Complete your details", href: o.intake_url }] : []),
                        { label: isOpen ? "Hide services" : "Show services", onClick: () => toggle(o.key) },
                      ]}
                    />
                  </td>
                </tr>
                {isOpen && (
                  <tr data-rt-detail className="bg-[#0A1F1C]/[0.02]">
                    <td colSpan={6} className="p-0">
                      <ServiceList id={panelId} services={services} />
                    </td>
                  </tr>
                )}
              </tbody>
            );
          })}
        </ResponsiveTable>
      </div>

      <Pagination paginator={orders} />
    </>
  );
}

Index.layout = {
  breadcrumbs: [
    { title: "My orders", href: "/portal/services/orders" },
  ],
};
