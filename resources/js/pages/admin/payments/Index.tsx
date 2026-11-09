import { Head, router, useForm } from "@inertiajs/react";
import { attentionRow, attentionTitle } from "@/components/attention";
import ResponsiveTable, { RowMenu } from "@/components/responsive-table";
import React, { useState } from "react";
import Modal from "@/components/admin/modal";
import Pagination from "@/components/admin/pagination";
import { route } from "ziggy-js";
import StatusBadge from "@/components/admin/status-badge";
import PaymentChargesSettings from "@/components/admin/payment-charges-settings";

const STATUS_TONE: Record<string, string> = { pending: "gray", success: "green", failed: "red", refunded: "gold" };
const STATUS_OPTIONS = Object.keys(STATUS_TONE);
// A payment is *refunded* with the Refund action (it also relabels the order it paid), never by picking a status.
const FORM_STATUS_OPTIONS = STATUS_OPTIONS.filter((s) => s !== "refunded");
const TYPE_OPTIONS = ["full", "deposit", "balance", "refund"];
const PROVIDER_OPTIONS = ["paystack", "bank_transfer", "other"];

// Mirrors Payment::PAYABLE_TYPES — branding / virtual-address /
// digital-marketing orders are ServiceOrders now.
const PAYABLE_TYPE_OPTIONS = [
  { value: "engagement", label: "Order (package or cart checkout)" },
  { value: "service-order", label: "Standalone service order" },
];

const fieldClass = "w-full rounded-lg border border-[#0A1F1C]/12 px-3 py-2 text-[13.5px] outline-none focus:border-blue-500";

export default function Index({ payments, filters, stats, clients, engagements, serviceOrders, chargeSettings }: { payments: any; filters: any; stats: any; clients: any[]; engagements: any[]; serviceOrders: any[]; chargeSettings?: any }) {
  const [showCreate, setShowCreate] = useState(false);
  const [showCharges, setShowCharges] = useState(false);
  const [editing, setEditing] = useState(null);

  const refundForm = useForm({ reason: "" });
  const [refunding, setRefunding] = useState<any>(null);
  const createForm = useForm({ client_id: "", payable_type: "engagement", payable_id: "", amount: "", type: "full", provider: "paystack", status: "pending" });
  const editForm = useForm({ amount: "", type: "full", provider: "paystack", status: "pending" });

  function applyFilter(status: string) {
    router.get(route("admin.payments.index"), { ...filters, status }, { preserveState: true });
  }

  function confirm(payment: any) {
    router.patch(route("admin.payments.confirm", payment.id), {}, { preserveScroll: true });
  }

  function submitCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    createForm.post(route("admin.payments.store"), {
      onSuccess: () => { createForm.reset(); setShowCreate(false); },
    });
  }

  function openEdit(payment: any) {
    editForm.setData({ amount: payment.amount, type: payment.type, provider: payment.provider, status: payment.status });
    setEditing(payment);
  }

  function submitEdit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editing) return;
    editForm.patch(route("admin.payments.update", editing.id), {
      preserveScroll: true,
      onSuccess: () => setEditing(null),
    });
  }

  function openRefund(payment: any) {
    refundForm.reset();
    refundForm.clearErrors();
    setRefunding(payment);
  }

  function submitRefund(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!refunding) return;
    refundForm.patch(route("admin.payments.refund", refunding.id), {
      preserveScroll: true,
      onSuccess: () => setRefunding(null),
    });
  }

  function payableOptions(): any[] {
    const map: Record<string, any[]> = {
      "engagement": engagements,
      "service-order": serviceOrders,
    };
    return (map[createForm.data.payable_type] || []).filter((r) => String(r.client_id) === String(createForm.data.client_id));
  }

  return (
    <>
      <Head title="Payments" />

      <div className="mb-3 md:mb-5">
        <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">Payments</h1>
        <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
          All client payments, refunds, and invoices across every order type.
        </p>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-2 md:mb-5 md:gap-3 md:grid-cols-4">
        <StatCard label="Total revenue" value={`₦${Number(stats.total_revenue).toLocaleString()}`} />
        <StatCard label="Successful" value={stats.successful} />
        <StatCard label="Pending" value={stats.pending} />
        <StatCard label="Refunded" value={stats.refunded} />
        <StatCard label="VAT collected" value={`₦${Number(stats.vat_collected ?? 0).toLocaleString()}`} />
        <StatCard label="Gateway fees collected" value={`₦${Number(stats.fees_collected ?? 0).toLocaleString()}`} />
      </div>

      <div className="mb-4 flex items-center justify-between gap-3">
        <select value={filters.status || ""} onChange={(e) => applyFilter(e.target.value)} className="min-w-[8.5rem] flex-1 rounded-xl border border-[#0A1F1C]/12 bg-white px-2.5 py-1.5 text-[12.5px] text-[#0A1F1C] md:min-w-0 md:flex-none md:px-3.5 md:py-2 md:text-[13.5px] focus:border-[#373461] focus:outline-none focus:ring-1 focus:ring-[#373461]/20">
          <option value="">All statuses</option>
          {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        {chargeSettings && (
          <button onClick={() => setShowCharges(true)} className="rounded-xl border border-[#0A1F1C]/15 bg-white px-3 py-1.5 text-[12.5px] font-semibold text-[#0A1F1C] md:px-4 md:py-2 md:text-[13.5px]">
            VAT &amp; fees
          </button>
        )}
        <button onClick={() => setShowCreate(true)} className="rounded-xl bg-[#373461] px-3 py-1.5 text-[12.5px] font-semibold text-white md:px-4 md:py-2 md:text-[13.5px]">
          Record payment
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white">
        <ResponsiveTable>
          <thead className="border-b border-[#0A1F1C]/8 bg-[#0A1F1C]/[0.02] text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">
            <tr>
              <th className="px-4 py-3">Reference</th>
              <th className="px-4 py-3">Client</th>
              <th className="px-4 py-3">For</th>
              <th className="px-4 py-3">Amount</th>
              <th className="px-4 py-3">Provider</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {payments?.data.map((p: any) => (
              <tr key={p.id} title={attentionTitle(p)} className={`border-b border-[#0A1F1C]/6 last:border-0 ${attentionRow(p)}`}>
                <td data-cell="title" className="px-4 py-3 font-medium">{p.reference}</td>
                <td data-cell="meta" data-label="Client" className="px-4 py-3">{p.client?.name}</td>
                <td data-cell="meta" data-label="For" className="px-4 py-3 text-[#0A1F1C]/60">{p.payable?.reference || "—"}</td>
                <td data-cell="meta" data-label="Amount" className="px-4 py-3">
                  ₦{Number(p.amount).toLocaleString()}
                  {(Number(p.vat_amount) > 0 || Number(p.gateway_fee) > 0) && (
                    <div className="text-[11px] text-[#0A1F1C]/45">
                      incl. VAT ₦{Number(p.vat_amount).toLocaleString()} · fee ₦{Number(p.gateway_fee).toLocaleString()}
                    </div>
                  )}
                </td>
                <td data-cell="meta" data-label="Provider" className="px-4 py-3 capitalize">{p.provider.replace("_", " ")}</td>
                <td data-cell="status" className="px-4 py-3">
                  <StatusBadge label={p.status} tone={STATUS_TONE[p.status]} />
                  {p.status === "refunded" ? (
                    (p.refunded_by_user?.name || p.refund_reason) && (
                      <div className="mt-1 text-[11.5px] text-[#0A1F1C]/55">
                        {p.refunded_by_user?.name ? `Refunded by ${p.refunded_by_user.name}` : "Refunded"}
                        {p.refund_reason ? ` — ${p.refund_reason}` : ""}
                      </div>
                    )
                  ) : (
                    p.confirmed_by_user?.name && (
                      <div className="mt-1 text-[11.5px] text-[#0A1F1C]/55">Confirmed by {p.confirmed_by_user.name}</div>
                    )
                  )}
                </td>
                <td data-cell="actions" className="px-4 py-3 text-right">
                  {/* Every action lives in the "⋯" menu. */}
                  <RowMenu
                    always
                    label={`Actions for ${p.reference}`}
                    actions={[
                      {
                        label: "Preview invoice",
                        hidden: p.status !== "success",
                        onClick: () => window.open(route("admin.payments.invoice.preview", p.id), "_blank", "noopener,noreferrer"),
                      },
                      {
                        label: "View proof of payment",
                        hidden: !(p.provider === "bank_transfer" && p.meta?.proof),
                        onClick: () => window.open(route("admin.payments.proof", p.id), "_blank", "noopener,noreferrer"),
                      },
                      { label: "Refund", hidden: p.status !== "success", onClick: () => openRefund(p) },
                      { label: "Edit", onClick: () => openEdit(p) },
                      {
                        label: "Confirm payment",
                        hidden: !(p.provider === "bank_transfer" && p.status === "pending"),
                        onClick: () => confirm(p),
                      },
                    ]}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </ResponsiveTable>
      </div>

      <Pagination paginator={payments} />

      {showCharges && chargeSettings && (
        <PaymentChargesSettings settings={chargeSettings} onClose={() => setShowCharges(false)} />
      )}

      {showCreate && (
        <Modal title="Record a payment" onClose={() => setShowCreate(false)}>
          <form onSubmit={submitCreate} className="space-y-3">
            <select
              value={createForm.data.client_id}
              onChange={(e) => createForm.setData({ ...createForm.data, client_id: e.target.value, payable_id: "" })}
              className={fieldClass}
            >
              <option value="">Select client…</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>

            <select
              value={createForm.data.payable_type}
              onChange={(e) => createForm.setData({ ...createForm.data, payable_type: e.target.value, payable_id: "" })}
              className={fieldClass}
            >
              {PAYABLE_TYPE_OPTIONS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>

            <select
              value={createForm.data.payable_id}
              onChange={(e) => {
                const picked = payableOptions().find((r) => String(r.id) === e.target.value);
                createForm.setData({
                  ...createForm.data,
                  payable_id: e.target.value,
                  amount: picked ? picked.amount : createForm.data.amount,
                });
              }}
              disabled={!createForm.data.client_id}
              className={fieldClass}
            >
              <option value="">Select order…</option>
              {payableOptions().map((r) => (
                <option key={r.id} value={r.id}>{r.reference} — ₦{Number(r.amount).toLocaleString()}</option>
              ))}
            </select>

            <input type="number" placeholder="Amount" value={createForm.data.amount} onChange={(e) => createForm.setData("amount", e.target.value)} className={fieldClass} />
            <select value={createForm.data.type} onChange={(e) => createForm.setData("type", e.target.value)} className={fieldClass}>
              {TYPE_OPTIONS.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
            <select value={createForm.data.provider} onChange={(e) => createForm.setData("provider", e.target.value)} className={fieldClass}>
              {PROVIDER_OPTIONS.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
            <select value={createForm.data.status} onChange={(e) => createForm.setData("status", e.target.value)} className={fieldClass}>
              {FORM_STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>

            <button disabled={createForm.processing} className="w-full rounded-lg bg-[#373461] py-1.5 text-[12.5px] font-semibold md:py-2 md:text-[13.5px] text-white disabled:opacity-50">
              {createForm.processing ? "Recording…" : "Record payment"}
            </button>
          </form>
        </Modal>
      )}

      {editing && (
        <Modal title={`Edit ${(editing as any).reference}`} onClose={() => setEditing(null)}>
          <form onSubmit={submitEdit} className="space-y-3">
            <input type="number" placeholder="Amount" value={editForm.data.amount} onChange={(e) => editForm.setData("amount", e.target.value)} className={fieldClass} />
            <select value={editForm.data.type} onChange={(e) => editForm.setData("type", e.target.value)} className={fieldClass}>
              {TYPE_OPTIONS.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
            <select value={editForm.data.provider} onChange={(e) => editForm.setData("provider", e.target.value)} className={fieldClass}>
              {PROVIDER_OPTIONS.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
            <select value={editForm.data.status} onChange={(e) => editForm.setData("status", e.target.value)} className={fieldClass}>
              {(editing?.status === "refunded" ? STATUS_OPTIONS : FORM_STATUS_OPTIONS).map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <button disabled={editForm.processing} className="w-full rounded-lg bg-[#373461] py-1.5 text-[12.5px] font-semibold md:py-2 md:text-[13.5px] text-white disabled:opacity-50">
              {editForm.processing ? "Saving…" : "Save changes"}
            </button>
          </form>
        </Modal>
      )}

      {refunding && (
        <Modal title={`Refund ${refunding.reference}`} onClose={() => setRefunding(null)}>
          <form onSubmit={submitRefund} className="space-y-3">
            <p className="text-[13px] text-[#0A1F1C]/70">
              This marks the ₦{Number(refunding.amount).toLocaleString()} payment as refunded, and the order it paid will read
              “Refunded” instead of “Paid”. It does not send any money back — return the funds to the client yourself.
            </p>
            <textarea
              rows={3}
              maxLength={500}
              placeholder="Reason (optional)"
              value={refundForm.data.reason}
              onChange={(e) => refundForm.setData("reason", e.target.value)}
              className={fieldClass}
            />
            {refundForm.errors.reason && <p className="text-[13px] text-[#B3401F]">{refundForm.errors.reason}</p>}
            {(refundForm.errors as Record<string, string>).payment && (
              <p className="text-[13px] text-[#B3401F]">{(refundForm.errors as Record<string, string>).payment}</p>
            )}
            <button disabled={refundForm.processing} className="w-full rounded-lg bg-[#B3401F] py-1.5 text-[12.5px] font-semibold text-white disabled:opacity-50 md:py-2 md:text-[13.5px]">
              {refundForm.processing ? "Refunding…" : "Refund payment"}
            </button>
          </form>
        </Modal>
      )}
    </>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white px-3 py-2.5 md:p-4">
      <p className="text-[10px] uppercase tracking-wide text-[#0A1F1C]/40 md:text-[11px]">{label}</p>
      <p className="mt-0.5 truncate font-serif text-base font-semibold md:mt-1 md:text-xl">{value}</p>
    </div>
  );
}

Index.layout = {
  breadcrumbs: [
    { title: "Payments", href: "/admin/payments" },
  ],
};
