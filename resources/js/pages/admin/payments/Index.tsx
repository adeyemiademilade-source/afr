import { Head, router, useForm } from "@inertiajs/react";
import React, { useState } from "react";
import Modal from "@/components/admin/modal";
import Pagination from "@/components/admin/pagination";
import { route } from "ziggy-js";
import StatusBadge from "@/components/admin/status-badge";
import { BookCheck, Check, Download, Pencil, Receipt, Save, } from "lucide-react";

const STATUS_TONE: Record<string, string> = { pending: "gray", success: "green", failed: "red", refunded: "gold" };
const STATUS_OPTIONS = Object.keys(STATUS_TONE);
const TYPE_OPTIONS = ["full", "deposit", "balance", "refund"];
const PROVIDER_OPTIONS = ["paystack", "bank_transfer", "other"];

const PAYABLE_TYPE_OPTIONS = [
  { value: "engagement", label: "Business registration (engagement)" },
  { value: "branding-order", label: "Branding order" },
  { value: "virtual-address-order", label: "Virtual address order" },
  { value: "digital-marketing-order", label: "Digital marketing order" },
];

const fieldClass = "w-full rounded-lg border border-[#0A1F1C]/12 px-3 py-2 text-[13.5px] outline-none focus:border-blue-500";

export default function Index({ payments, filters, stats, clients, engagements, brandingOrders, virtualAddressOrders, digitalMarketingOrders }: { payments: any; filters: any; stats: any; clients: any[]; engagements: any[]; brandingOrders: any[]; virtualAddressOrders: any[]; digitalMarketingOrders: any[] }) {
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState(null);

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

  function payableOptions(): any[] {
    const map: Record<string, any[]> = {
      "engagement": engagements,
      "branding-order": brandingOrders,
      "virtual-address-order": virtualAddressOrders,
      "digital-marketing-order": digitalMarketingOrders,
    };
    return (map[createForm.data.payable_type] || []).filter((r) => String(r.client_id) === String(createForm.data.client_id));
  }

  return (
    <>
      <Head title="Payments" />

      <div className="mb-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <StatCard label="Total revenue" value={`₦${Number(stats.total_revenue).toLocaleString()}`} />
        <StatCard label="Successful" value={stats.successful} />
        <StatCard label="Pending" value={stats.pending} />
        <StatCard label="Refunded" value={stats.refunded} />
      </div>

      <div className="mb-4 flex items-center justify-between gap-3">
        <select value={filters.status || ""} onChange={(e) => applyFilter(e.target.value)} className="rounded-xl border border-[#0A1F1C]/12 bg-white px-3 py-2 text-[13.5px]">
          <option value="">All statuses</option>
          {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <button onClick={() => setShowCreate(true)} className="rounded-xl bg-[#0F3D2E] px-4 py-2 text-[13.5px] font-semibold text-white">
          Record payment
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white">
        <table className="w-full text-left text-[13.5px]">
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
              <tr key={p.id} className="border-b border-[#0A1F1C]/6 last:border-0">
                <td className="px-4 py-3 font-medium">{p.reference}</td>
                <td className="px-4 py-3">{p.client?.name}</td>
                <td className="px-4 py-3 text-[#0A1F1C]/60">{p.payable?.reference || "—"}</td>
                <td className="px-4 py-3">₦{Number(p.amount).toLocaleString()}</td>
                <td className="px-4 py-3 capitalize">{p.provider.replace("_", " ")}</td>
                <td className="px-4 py-3"><StatusBadge label={p.status} tone={STATUS_TONE[p.status]} /></td>
                <td className="px-4 py-3 text-right">
                  <div className="flex justify-end gap-3">
                    {p.status === "success" && (
                      <>
                        <a href={route("admin.payments.invoice.preview", p.id)} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#0A1F1C]/60 hover:text-[#0A1F1C]" title="Preview Invoice">
                          <Save className="h-4 w-4" />
                        </a>
                        {/* <a href={route("admin.payments.invoice.download", p.id)} className="font-semibold text-[#0A1F1C]/60 hover:text-[#0A1F1C]" title="Download Invoice">
                          <Download className="h-4 w-4" />
                        </a> */}
                      </>
                    )}
                    <button onClick={() => openEdit(p)} className="font-semibold text-[#0A1F1C]/60 hover:text-[#0A1F1C]">
                      <Pencil className="h-4 w-4" />
                    </button>
                    {p.provider === "bank_transfer" && p.status === "pending" && (
                      <button onClick={() => confirm(p)} className="rounded-lg bg-[#EAF4EF] px-2.5 py-1 text-[12px] font-semibold text-[#0B6E4F]">
                        <Check className="h-4 w-4" />
                      </button>
                    )}
                    
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Pagination paginator={payments} />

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
              {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>

            <button disabled={createForm.processing} className="w-full rounded-lg bg-[#0F3D2E] py-2 text-[13.5px] font-semibold text-white disabled:opacity-50">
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
              {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <button disabled={editForm.processing} className="w-full rounded-lg bg-[#0F3D2E] py-2 text-[13.5px] font-semibold text-white disabled:opacity-50">
              {editForm.processing ? "Saving…" : "Save changes"}
            </button>
          </form>
        </Modal>
      )}
    </>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-4">
      <p className="text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">{label}</p>
      <p className="mt-1 font-serif text-xl font-semibold">{value}</p>
    </div>
  );
}