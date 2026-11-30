import { Head, Link, router } from "@inertiajs/react";
import { useState } from "react";
import { route } from "ziggy-js";
import { FilePlus2, Mail, Pencil, Receipt, Wallet } from "lucide-react";
import StatusBadge from "@/components/admin/status-badge";
import ResponsiveTable from "@/components/responsive-table";
import {
  AddServiceModal,
  EditBundleModal,
  RecordPaymentModal,
  SendInvoiceModal,
  type BillingOrder,
  type BundleService,
  type ServiceOption,
  type VatInfo,
} from "@/components/admin/client-billing-modals";

type KycStatus = "pending" | "submitted" | "verified" | "rejected";

type Client = {
  id: number;
  reference: string;
  name: string;
  email: string;
  phone: string | null;
  location: string | null;
  kyc_status: KycStatus;
  advisor_id: number | null;
  advisor: { id: number; title: string; user: { id: number; name: string } | null } | null;
  lifetime_value: number | string | null;
  created_at: string | null;
};

type EngagementRow = Omit<BillingOrder, "kind" | "paid" | "refunded" | "status" | "amount" | "id" | "reference"> & {
  id: number;
  reference: string;
  package_name: string | null;
  services: BundleService[];
  edit_block_reason: string | null;
  status: string;
  amount: number | string | null;
  id: number;
  reference: string;
  status: string;
  amount: number | string | null;
  paid: boolean;
  refunded: boolean;
  awaiting_quote: boolean;
  advisor_name: string | null;
  created_at: string | null;
};

type OrderRow = BillingOrder & {
  advisor_name: string | null;
  created_at: string | null;
};

type PaymentRow = {
  id: number;
  reference: string;
  amount: number | string;
  type: string | null;
  provider: string | null;
  status: string;
  paid_at: string | null;
  created_at: string | null;
  payable_kind: "engagement" | "service-order" | null;
  payable_id: number | null;
  payable_reference: string | null;
};

type DocumentRow = {
  id: number;
  reference: string;
  type: string;
  status: string;
  original_filename: string | null;
  source: "client" | "staff";
  created_at: string | null;
};

type ObligationRow = {
  id: number;
  reference: string;
  type: string;
  status: string;
  due_date: string | null;
};

type QuoteRequestRow = {
  id: number;
  reference: string;
  status: string;
  service_count: number;
  created_at: string | null;
};

type AdvisorOption = {
  id: number;
  title: string;
  verification_status: string;
  user: { id: number; name: string } | null;
};

type Stats = {
  engagements: number;
  service_orders: number;
  open_orders: number;
  lifetime_value: number | string | null;
  outstanding: number;
  documents_pending: number;
  obligations_overdue: number;
};

const KYC_OPTIONS: KycStatus[] = ["pending", "submitted", "verified", "rejected"];
const KYC_TONE: Record<string, string> = { pending: "gray", submitted: "gold", verified: "green", rejected: "red" };

const ORDER_STATUS_LABEL: Record<string, string> = {
  pending_payment: "Awaiting payment",
  in_progress: "In progress",
  completed: "Completed",
  cancelled: "Cancelled",
};
const ORDER_STATUS_TONE: Record<string, string> = {
  pending_payment: "gold",
  in_progress: "blue",
  completed: "green",
  cancelled: "gray",
};

const PAYMENT_TONE: Record<string, string> = { pending: "gray", success: "green", failed: "red", refunded: "gold" };
const DOCUMENT_TONE: Record<string, string> = { pending: "gold", approved: "green", rejected: "red" };
const OBLIGATION_TONE: Record<string, string> = { upcoming: "gray", overdue: "red", completed: "green" };
const QUOTE_TONE: Record<string, string> = { pending: "gold", contacted: "blue", converted: "green", closed: "gray" };

function formatDate(value: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

function money(value: number | string | null | undefined) {
  if (value == null) return "—";
  return `₦${Number(value).toLocaleString()}`;
}

function humanize(value: string | null | undefined) {
  return value ? value.replace(/_/g, " ") : "—";
}

/** Payment state of an order/case, in the words the rest of the admin uses. */
function paymentLabel(row: { paid: boolean; refunded: boolean; status: string; amount: number | string | null }) {
  if (row.refunded) return { label: "Refunded", tone: "gold" };
  if (row.paid) return { label: "Paid", tone: "green" };
  if (row.status === "cancelled") return { label: "—", tone: "gray" };
  return { label: "Unpaid", tone: "gray" };
}

function statCard(label: string, value: string | number, accent?: string) {
  return (
    <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white px-3 py-2.5 md:px-4 md:py-3.5">
      <div className="text-[10px] uppercase tracking-wide text-[#0A1F1C]/40 md:text-[11px]">{label}</div>
      <div className="mt-0.5 truncate text-lg font-semibold md:mt-1 md:text-[22px]" style={accent ? { color: accent } : undefined}>
        {value}
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">{label}</div>
      <div className="mt-0.5 text-[13px] text-[#0A1F1C] md:mt-1 md:text-[14px]">{children ?? "—"}</div>
    </div>
  );
}

function SectionCard({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <div className="mb-5 rounded-2xl border border-[#0A1F1C]/8 bg-white p-3 md:p-4">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <div className="text-[13.5px] font-semibold text-[#0A1F1C]">{title}</div>
        {note && <div className="text-[11.5px] text-[#0A1F1C]/40">{note}</div>}
      </div>
      {children}
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="text-[13px] text-[#0A1F1C]/40">{children}</p>;
}

function TableWrap({ children }: { children: React.ReactNode }) {
  return (
    <div className="overflow-hidden rounded-xl border border-[#0A1F1C]/8">
      <ResponsiveTable className="text-[13px]">{children}</ResponsiveTable>
    </div>
  );
}

const THEAD = "bg-[#0A1F1C]/[0.02] text-[11px] uppercase tracking-wide text-[#0A1F1C]/40";

export default function ClientShow({
  client,
  engagements,
  orders,
  payments,
  documents,
  obligations,
  quoteRequests,
  stats,
  counts,
  limit,
  advisors,
  services,
  vat,
  invoiceable_count,
  onboarded,
  temporary_password,
}: {
  client: Client;
  engagements: EngagementRow[];
  orders: OrderRow[];
  payments: PaymentRow[];
  documents: DocumentRow[];
  obligations: ObligationRow[];
  quoteRequests: QuoteRequestRow[];
  stats: Stats;
  counts: { payments: number; documents: number; obligations: number };
  limit: number;
  advisors: AdvisorOption[];
  services: ServiceOption[];
  vat: VatInfo;
  invoiceable_count: number;
  onboarded: { at: string | null; by: string | null; welcome_sent_at: string | null; has_login: boolean };
  temporary_password: string | null;
}) {
  const [modal, setModal] = useState<null | "service" | "invoice" | { payFor: BillingOrder } | { editBundle: EngagementRow }>(null);
  const [copied, setCopied] = useState(false);
  const billingClient = { id: client.id, name: client.name, email: client.email };

  function resendWelcome() {
    if (!confirm(`Send ${client.name} a new welcome email? This sets a new temporary password and replaces the one they sign in with now.`)) return;
    router.post(route("admin.clients.resend-welcome", client.id), {}, { preserveScroll: true });
  }

  function updateKyc(status: string) {
    router.patch(route("admin.clients.update", client.id), { kyc_status: status }, { preserveScroll: true });
  }

  function assignAdvisor(advisorId: string) {
    router.patch(route("admin.clients.assign-advisor", client.id), { advisor_id: advisorId || null }, { preserveScroll: true });
  }

  const truncated = (shown: number, total: number) => (total > shown ? `Latest ${shown} of ${total}` : undefined);

  return (
    <>
      <Head title={client.name} />

      <div className="mb-3 md:mb-4">
        <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">{client.name}</h1>
        <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
          {[client.email, client.location].filter(Boolean).join(" · ")}
        </p>
      </div>

      <div className="mb-4">
        <Link href={route("admin.clients.index")} className="text-[13px] font-semibold text-[#0A1F1C]/60 hover:text-[#0A1F1C]">
          ← Back to clients
        </Link>
      </div>

      <div className="mb-4 flex flex-wrap justify-end gap-2">
        <button
          onClick={() => setModal("service")}
          className="flex items-center gap-1.5 rounded-lg bg-[#0B6E4F] px-3 py-1.5 text-[12.5px] font-semibold text-white hover:bg-[#0B6E4F]/90"
        >
          <FilePlus2 size={14} /> Add service
        </button>
        <button
          onClick={() => setModal("invoice")}
          disabled={invoiceable_count === 0}
          title={invoiceable_count === 0 ? "Nothing unpaid to invoice" : undefined}
          className="flex items-center gap-1.5 rounded-lg border border-[#0A1F1C]/12 bg-white px-3 py-1.5 text-[12.5px] font-semibold text-[#0A1F1C]/80 hover:bg-[#0A1F1C]/[0.03] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Receipt size={14} /> Send invoice{invoiceable_count > 0 ? ` (${invoiceable_count})` : ""}
        </button>
        {onboarded.has_login && (
          <button
            onClick={resendWelcome}
            className="flex items-center gap-1.5 rounded-lg border border-[#0A1F1C]/12 bg-white px-3 py-1.5 text-[12.5px] font-semibold text-[#0A1F1C]/80 hover:bg-[#0A1F1C]/[0.03]"
          >
            <Mail size={14} /> Resend welcome email
          </button>
        )}
        <Link
          href={route("admin.advisor-chat.show", client.id)}
          className="rounded-lg bg-[#373461] px-3 py-1.5 text-[12.5px] font-semibold text-white"
        >
          Message client
        </Link>
      </div>

      {temporary_password && (
        <div className="mb-4 rounded-xl border border-[#C9A227]/40 bg-[#FBF3E1] px-4 py-3 text-[13px] text-[#8A6D1D]">
          <div className="font-semibold">Temporary sign-in details — shown once</div>
          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">
            <span>Email: <span className="font-mono">{client.email}</span></span>
            <span>Password: <span className="font-mono select-all">{temporary_password}</span></span>
            <button
              onClick={() => {
                navigator.clipboard?.writeText(temporary_password);
                setCopied(true);
              }}
              className="rounded-md border border-[#C9A227]/50 px-2 py-0.5 text-[12px] font-semibold hover:bg-[#C9A227]/10"
            >
              {copied ? "Copied" : "Copy password"}
            </button>
          </div>
          <div className="mt-1 text-[12px]">Pass it to the client securely. They can change it from Settings → Security.</div>
        </div>
      )}

      {/* Stats */}
      <div className="mb-4 grid grid-cols-3 gap-2 md:mb-5 md:gap-3 lg:grid-cols-6">
        {statCard("Cases", stats.engagements)}
        {statCard("Service orders", stats.service_orders)}
        {statCard("Open orders", stats.open_orders, "#373461")}
        {statCard("Lifetime value", money(stats.lifetime_value ?? 0), "#0B6E4F")}
        {statCard("Outstanding", money(stats.outstanding), stats.outstanding > 0 ? "#B3401F" : undefined)}
        {statCard("Documents to review", stats.documents_pending, "#8a6d16")}
      </div>

      {(stats.obligations_overdue > 0 || client.kyc_status === "submitted") && (
        <div className="mb-5 flex flex-wrap gap-2">
          {client.kyc_status === "submitted" && (
            <div className="rounded-xl border border-[#C9A227]/30 bg-[#FBF3E1] px-3 py-2 text-[12.5px] text-[#8A6D1D]">
              KYC has been submitted and is waiting for review.
            </div>
          )}
          {stats.obligations_overdue > 0 && (
            <div className="rounded-xl border border-[#B3401F]/30 bg-[#FBEEE9] px-3 py-2 text-[12.5px] text-[#B3401F]">
              {stats.obligations_overdue} compliance obligation{stats.obligations_overdue === 1 ? " is" : "s are"} overdue.
            </div>
          )}
        </div>
      )}

      {/* Profile */}
      <div className="mb-5 rounded-2xl border border-[#0A1F1C]/8 bg-white p-4 md:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[18px] font-semibold text-[#0A1F1C]">{client.name}</div>
            <div className="text-[13px] text-[#0A1F1C]/50">
              {client.reference} · Joined {formatDate(client.created_at)}
              {onboarded.at && (
                <>
                  {" "}· Onboarded by {onboarded.by ?? "staff"} on {formatDate(onboarded.at)}
                  {onboarded.welcome_sent_at ? ` · welcome email sent ${formatDate(onboarded.welcome_sent_at)}` : " · no welcome email sent"}
                </>
              )}
            </div>
          </div>
          <StatusBadge label={client.kyc_status} tone={KYC_TONE[client.kyc_status] ?? "gray"} />
        </div>

        <div className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-[#0A1F1C]/8 pt-4 md:gap-6 md:pt-6 sm:grid-cols-3">
          <Field label="Email">{client.email}</Field>
          <Field label="Phone">{client.phone || "—"}</Field>
          <Field label="Location">{client.location || "—"}</Field>
          <Field label="KYC status">
            <select
              value={client.kyc_status}
              onChange={(e) => updateKyc(e.target.value)}
              className="rounded-lg border border-[#0A1F1C]/12 bg-white px-2 py-1 text-[13px]"
            >
              {KYC_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Primary advisor">
            <select
              value={client.advisor_id ?? ""}
              onChange={(e) => assignAdvisor(e.target.value)}
              className="max-w-full rounded-lg border border-[#0A1F1C]/12 bg-white px-2 py-1 text-[13px]"
            >
              <option value="">Unassigned</option>
              {advisors.map((a) => (
                // Unverified advisors can't take clients (the server refuses), so don't offer them —
                // except the one already assigned, so the select still shows the current value.
                <option key={a.id} value={a.id} disabled={a.verification_status !== "verified" && a.id !== client.advisor_id}>
                  {a.user?.name} — {a.title}
                  {a.verification_status !== "verified" ? " (not verified)" : ""}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </div>

      {/* Cases */}
      <SectionCard title="Cases & bundles" note="Several services paid with one payment">
        {engagements.length === 0 ? (
          <Empty>No cases yet.</Empty>
        ) : (
          <TableWrap>
            <thead className={THEAD}>
              <tr>
                <th className="px-3 py-2">Case</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Payment</th>
                <th className="px-3 py-2 text-right">Amount</th>
                <th className="px-3 py-2">Advisor</th>
                <th className="px-3 py-2">Created</th>
                <th className="px-3 py-2"></th>
              </tr>
            </thead>
            <tbody>
              {engagements.map((e) => {
                const pay = paymentLabel(e);
                return (
                  <tr key={e.id} className="border-t border-[#0A1F1C]/6">
                    <td data-cell="title" className="px-3 py-2">
                      <Link href={route("admin.engagements.show", e.id)} className="font-medium text-[#0A1F1C] hover:text-[#373461] hover:underline">
                        {e.reference}
                      </Link>
                      <div data-rt-sub className="text-[11px] text-[#0A1F1C]/40">{e.package_name ?? "—"}</div>
                    </td>
                    <td data-cell="status" className="px-3 py-2">
                      <StatusBadge label={ORDER_STATUS_LABEL[e.status] ?? humanize(e.status)} tone={ORDER_STATUS_TONE[e.status] ?? "gray"} />
                    </td>
                    <td data-cell="meta" data-label="Payment" className="px-3 py-2">
                      <StatusBadge label={pay.label} tone={pay.tone} />
                    </td>
                    <td data-cell="meta" data-label="Amount" className="px-3 py-2 text-right text-[#0A1F1C]/80">
                      {money(e.amount)}
                      {e.awaiting_quote && <div className="text-[11px] text-[#8A6D1D]">+ awaiting quote</div>}
                      {e.amount_paid > 0 && (e.remaining ?? 0) > 0 && (
                        <div className="text-[11px] text-[#8A6D1D]">Balance {money(e.remaining)} due</div>
                      )}
                    </td>
                    <td data-cell="meta" data-label="Advisor" className="px-3 py-2 text-[#0A1F1C]/70">{e.advisor_name ?? "—"}</td>
                    <td data-cell="meta" data-label="Created" className="px-3 py-2 text-[#0A1F1C]/60">{formatDate(e.created_at)}</td>
                    <td data-cell="actions" className="px-3 py-2 text-right">
                      <button
                        onClick={() => setModal({ editBundle: e })}
                        disabled={e.edit_block_reason !== null}
                        title={e.edit_block_reason ?? "Change prices or add services to this bundle"}
                        className="mr-1.5 inline-flex items-center gap-1 rounded-lg border border-[#0A1F1C]/12 bg-white px-2.5 py-1 text-[12px] font-semibold text-[#0A1F1C]/75 hover:bg-[#0A1F1C]/[0.03] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Pencil size={13} /> Edit bundle
                      </button>
                      <button
                        onClick={() => setModal({ payFor: { ...e, kind: "bundle" } })}
                        disabled={e.payment_block_reason !== null}
                        title={e.payment_block_reason ?? "Record one payment for every service in this case"}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#0A1F1C]/12 bg-white px-2.5 py-1 text-[12px] font-semibold text-[#0A1F1C]/75 hover:bg-[#0A1F1C]/[0.03] disabled:cursor-not-allowed disabled:opacity-35"
                      >
                        <Wallet size={13} /> Record payment
                      </button>
                      {e.invoice_sent_at && (
                        <div className="mt-0.5 text-[10.5px] text-[#0A1F1C]/40">Invoiced {formatDate(e.invoice_sent_at)}</div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </TableWrap>
        )}
      </SectionCard>

      {/* Standalone service orders */}
      <SectionCard title="Service orders" note="Bought individually, outside a case">
        {orders.length === 0 ? (
          <Empty>No standalone service orders.</Empty>
        ) : (
          <TableWrap>
            <thead className={THEAD}>
              <tr>
                <th className="px-3 py-2">Order</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Payment</th>
                <th className="px-3 py-2 text-right">Amount</th>
                <th className="px-3 py-2">Advisor</th>
                <th className="px-3 py-2">Created</th>
                <th className="px-3 py-2"></th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => {
                const pay = paymentLabel(o);
                return (
                  <tr key={o.id} className="border-t border-[#0A1F1C]/6">
                    <td data-cell="title" className="px-3 py-2">
                      <Link href={route("admin.service-orders.show", o.id)} className="font-medium text-[#0A1F1C] hover:text-[#373461] hover:underline">
                        {o.reference}
                      </Link>
                      <div data-rt-sub className="text-[11px] text-[#0A1F1C]/40">{o.service_name ?? "—"}</div>
                    </td>
                    <td data-cell="status" className="px-3 py-2">
                      <StatusBadge label={ORDER_STATUS_LABEL[o.status] ?? humanize(o.status)} tone={ORDER_STATUS_TONE[o.status] ?? "gray"} />
                    </td>
                    <td data-cell="meta" data-label="Payment" className="px-3 py-2">
                      <StatusBadge label={pay.label} tone={pay.tone} />
                    </td>
                    <td data-cell="meta" data-label="Amount" className="px-3 py-2 text-right text-[#0A1F1C]/80">
                      {o.amount == null ? <span className="text-[#8A6D1D]">Awaiting quote</span> : money(o.amount)}
                    </td>
                    <td data-cell="meta" data-label="Advisor" className="px-3 py-2 text-[#0A1F1C]/70">{o.advisor_name ?? "—"}</td>
                    <td data-cell="meta" data-label="Created" className="px-3 py-2 text-[#0A1F1C]/60">{formatDate(o.created_at)}</td>
                    <td data-cell="actions" className="px-3 py-2 text-right">
                      <button
                        onClick={() => setModal({ payFor: o })}
                        disabled={o.payment_block_reason !== null}
                        title={o.payment_block_reason ?? "Record a payment received for this order"}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#0A1F1C]/12 bg-white px-2.5 py-1 text-[12px] font-semibold text-[#0A1F1C]/75 hover:bg-[#0A1F1C]/[0.03] disabled:cursor-not-allowed disabled:opacity-35"
                      >
                        <Wallet size={13} /> Record payment
                      </button>
                      {o.invoice_sent_at && (
                        <div className="mt-0.5 text-[10.5px] text-[#0A1F1C]/40">
                          Invoiced {formatDate(o.invoice_sent_at)}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </TableWrap>
        )}
      </SectionCard>

      {/* Payments */}
      <SectionCard title="Payments" note={truncated(payments.length, counts.payments)}>
        {payments.length === 0 ? (
          <Empty>No payments yet.</Empty>
        ) : (
          <TableWrap>
            <thead className={THEAD}>
              <tr>
                <th className="px-3 py-2">Payment</th>
                <th className="px-3 py-2">For</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2 text-right">Amount</th>
                <th className="px-3 py-2">Date</th>
                <th className="px-3 py-2"></th>
              </tr>
            </thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p.id} className="border-t border-[#0A1F1C]/6">
                  <td data-cell="title" className="px-3 py-2">
                    <div className="font-medium text-[#0A1F1C]">{p.reference}</div>
                    <div data-rt-sub className="text-[11px] text-[#0A1F1C]/40">
                      {[humanize(p.type), humanize(p.provider)].filter((v) => v !== "—").join(" · ")}
                    </div>
                  </td>
                  <td data-cell="meta" data-label="For" className="px-3 py-2">
                    {p.payable_kind && p.payable_id ? (
                      <Link
                        href={route(p.payable_kind === "engagement" ? "admin.engagements.show" : "admin.service-orders.show", p.payable_id)}
                        className="text-[#373461] hover:underline"
                      >
                        {p.payable_reference ?? `#${p.payable_id}`}
                      </Link>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td data-cell="status" className="px-3 py-2">
                    <StatusBadge label={p.status} tone={PAYMENT_TONE[p.status] ?? "gray"} />
                  </td>
                  <td data-cell="meta" data-label="Amount" className="px-3 py-2 text-right text-[#0A1F1C]/80">{money(p.amount)}</td>
                  <td data-cell="meta" data-label="Date" className="px-3 py-2 text-[#0A1F1C]/60">{formatDate(p.paid_at ?? p.created_at)}</td>
                  <td data-cell="actions" className="px-3 py-2 text-right">
                    {p.status === "success" && (
                      <a
                        href={route("admin.payments.invoice.preview", p.id)}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[12px] font-semibold text-[#373461] hover:underline"
                      >
                        Invoice
                      </a>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        )}
      </SectionCard>

      {/* Documents */}
      <SectionCard title="Documents" note={truncated(documents.length, counts.documents)}>
        {documents.length === 0 ? (
          <Empty>No documents uploaded yet.</Empty>
        ) : (
          <TableWrap>
            <thead className={THEAD}>
              <tr>
                <th className="px-3 py-2">Document</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Uploaded by</th>
                <th className="px-3 py-2">Uploaded</th>
              </tr>
            </thead>
            <tbody>
              {documents.map((d) => (
                <tr key={d.id} className="border-t border-[#0A1F1C]/6">
                  <td data-cell="title" className="px-3 py-2">
                    <a
                      href={route("admin.documents.preview", d.id)}
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium capitalize text-[#0A1F1C] hover:text-[#373461] hover:underline"
                    >
                      {humanize(d.type)}
                    </a>
                    <div data-rt-sub className="text-[11px] text-[#0A1F1C]/40">
                      {[d.reference, d.original_filename].filter(Boolean).join(" · ")}
                    </div>
                  </td>
                  <td data-cell="status" className="px-3 py-2">
                    <StatusBadge label={d.status} tone={DOCUMENT_TONE[d.status] ?? "gray"} />
                  </td>
                  <td data-cell="meta" data-label="Uploaded by" className="px-3 py-2 text-[#0A1F1C]/70">
                    {d.source === "staff" ? "Staff" : "Client"}
                  </td>
                  <td data-cell="meta" data-label="Uploaded" className="px-3 py-2 text-[#0A1F1C]/60">{formatDate(d.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        )}
      </SectionCard>

      {/* Compliance */}
      <SectionCard title="Compliance obligations" note={truncated(obligations.length, counts.obligations)}>
        {obligations.length === 0 ? (
          <Empty>No compliance obligations.</Empty>
        ) : (
          <TableWrap>
            <thead className={THEAD}>
              <tr>
                <th className="px-3 py-2">Obligation</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Due</th>
              </tr>
            </thead>
            <tbody>
              {obligations.map((o) => (
                <tr key={o.id} className="border-t border-[#0A1F1C]/6">
                  <td data-cell="title" className="px-3 py-2">
                    <div className="font-medium capitalize text-[#0A1F1C]">{humanize(o.type)}</div>
                    <div data-rt-sub className="text-[11px] text-[#0A1F1C]/40">{o.reference}</div>
                  </td>
                  <td data-cell="status" className="px-3 py-2">
                    <StatusBadge label={o.status} tone={OBLIGATION_TONE[o.status] ?? "gray"} />
                  </td>
                  <td data-cell="meta" data-label="Due" className="px-3 py-2 text-[#0A1F1C]/60">{formatDate(o.due_date)}</td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        )}
      </SectionCard>

      {/* Quote requests */}
      {quoteRequests.length > 0 && (
        <SectionCard title="Custom quote requests">
          <TableWrap>
            <thead className={THEAD}>
              <tr>
                <th className="px-3 py-2">Request</th>
                <th className="px-3 py-2">Services</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Submitted</th>
              </tr>
            </thead>
            <tbody>
              {quoteRequests.map((q) => (
                <tr key={q.id} className="border-t border-[#0A1F1C]/6">
                  <td data-cell="title" className="px-3 py-2 font-medium text-[#0A1F1C]">
                    <Link href={route("admin.quote-requests.index")} className="hover:text-[#373461] hover:underline">
                      {q.reference}
                    </Link>
                  </td>
                  <td data-cell="meta" data-label="Services" className="px-3 py-2 text-[#0A1F1C]/70">{q.service_count}</td>
                  <td data-cell="status" className="px-3 py-2">
                    <StatusBadge label={q.status} tone={QUOTE_TONE[q.status] ?? "gray"} />
                  </td>
                  <td data-cell="meta" data-label="Submitted" className="px-3 py-2 text-[#0A1F1C]/60">{formatDate(q.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        </SectionCard>
      )}

      {modal === "service" && (
        <AddServiceModal client={billingClient} services={services} advisors={advisors} vat={vat} onClose={() => setModal(null)} />
      )}
      {modal === "invoice" && (
        <SendInvoiceModal
          client={billingClient}
          orders={[...orders, ...engagements.map((e): BillingOrder => ({ ...e, kind: "bundle" }))]}
          onClose={() => setModal(null)}
        />
      )}
      {modal !== null && typeof modal === "object" && "payFor" in modal && (
        <RecordPaymentModal client={billingClient} order={modal.payFor} onClose={() => setModal(null)} />
      )}
      {modal !== null && typeof modal === "object" && "editBundle" in modal && (
        <EditBundleModal
          client={billingClient}
          bundle={modal.editBundle}
          services={services}
          vat={vat}
          onClose={() => setModal(null)}
        />
      )}
    </>
  );
}

ClientShow.layout = {
  breadcrumbs: [
    { title: "Clients", href: "/admin/clients" },
    { title: "Client details", href: "#" },
  ],
};
