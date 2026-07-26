import { Head, router, useForm } from "@inertiajs/react";
import { useState } from "react";

import Modal from "@/components/admin/modal";
import Pagination from "@/components/admin/pagination";
import { route } from "ziggy-js";
import StatusBadge from "@/components/admin/status-badge";
import AdminLayout from "@/layouts/admin/layout";


const STATUS_OPTIONS = ["pending_payment", "onboarding", "in_progress", "paused", "completed", "cancelled"];

export default function Index({ orders, filters, clients, engagements, packages, advisors, vendors }: { orders: any; filters: any; clients: any[]; engagements: any[]; packages: any[]; advisors: any[]; vendors: any[] }) {
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState(null);
  const [vendorPick, setVendorPick] = useState<Record<number, string>>({});

  const createForm = useForm({ client_id: "", engagement_id: "", package_id: "", scope: "" });
  const editForm = useForm({ status: "pending_payment", advisor_id: "", scope: "", notes: "" });

  function applyFilter(status: string) {
    router.get(route("admin.digital-marketing.index"), { status }, { preserveState: true });
  }

  function updateStatus(order: any, status: string) {
    router.patch(route("admin.digital-marketing.update", order.id), { status }, { preserveScroll: true });
  }

  function assignVendor(order: any) {
    const vendorId = vendorPick[order.id];
    if (!vendorId) return;
    router.post(
      route("admin.job-assignments.store"),
      { vendor_id: vendorId, assignable_type: "digital-marketing-order", assignable_id: order.id },
      { preserveScroll: true }
    );
  }

  function submitCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    createForm.post(route("admin.digital-marketing.store"), {
      onSuccess: () => { createForm.reset(); setShowCreate(false); },
    });
  }

  function openEdit(order: any) {
    if(!order) return; // Guard clause: If there is no order provided, do nothing
    editForm.setData({
      status: order.status,
      advisor_id: order.advisor?.id || "",
      scope: order.scope || "",
      notes: order.notes || "",
    });
    setEditing(order);
  }

  function submitEdit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if(!editing) return; // Guard clause: If there is no active order being edited, do nothing
    editForm.patch(route("admin.digital-marketing.update", editing.id), {
      preserveScroll: true,
      onSuccess: () => setEditing(null),
    });
  }

  const relevantEngagements = engagements?.filter((e) => !createForm.data.client_id || e.client_id == createForm.data.client_id);

  return (
    <>
        <Head title="Digital Marketing Orders" />

        <div className="mb-4 flex items-center justify-between gap-3">
            <select value={filters.status || ""} onChange={(e) => applyFilter(e.target.value)} className="input w-auto">
            <option value="">All statuses</option>
            {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <button onClick={() => setShowCreate(true)} className="rounded-xl bg-[#0F3D2E] px-4 py-2 text-[13.5px] font-semibold text-white">
            New marketing order
            </button>
        </div>

        <div className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white">
            <table className="w-full text-left text-[13.5px]">
            <thead className="border-b border-[#0A1F1C]/8 bg-[#0A1F1C]/[0.02] text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">
                <tr>
                <th className="px-4 py-3">Reference</th>
                <th className="px-4 py-3">Client</th>
                <th className="px-4 py-3">Package</th>
                <th className="px-4 py-3">Cycle</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Vendor</th>
                <th className="px-4 py-3"></th>
                </tr>
            </thead>
            <tbody>
                {orders?.data.map((o) => (
                <tr key={o.id} className="border-b border-[#0A1F1C]/6 last:border-0">
                    <td className="px-4 py-3 font-medium">{o.reference}</td>
                    <td className="px-4 py-3">{o.client?.name}</td>
                    <td className="px-4 py-3">{o.package?.name}</td>
                    <td className="px-4 py-3 text-[#0A1F1C]/50">{o.package?.billing_cycle}</td>
                    <td className="px-4 py-3">
                    <select value={o.status} onChange={(e) => updateStatus(o, e.target.value)} className="rounded-lg border-none bg-transparent text-[13px] font-semibold">
                        {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                    </td>
                    <td className="px-4 py-3">
                    {o.vendor_assignment ? (
                        <span className="text-[12.5px] text-[#0A1F1C]/70">
                        {o.vendor_assignment.vendor?.name}
                        <span className="ml-1 text-[#0A1F1C]/40">({o.vendor_assignment.status})</span>
                        </span>
                    ) : (
                        <div className="flex items-center gap-1.5">
                        <select
                            value={vendorPick[o.id] || ""}
                            onChange={(e) => setVendorPick({ ...vendorPick, [o.id]: e.target.value })}
                            className="rounded-lg border border-[#0A1F1C]/15 px-1.5 py-1 text-[12px]"
                        >
                            <option value="">Assign…</option>
                            {vendors?.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
                        </select>
                        <button
                            onClick={() => assignVendor(o)}
                            disabled={!vendorPick[o.id]}
                            className="text-[12px] font-medium text-blue-600 hover:underline disabled:text-[#0A1F1C]/20"
                        >
                            Go
                        </button>
                        </div>
                    )}
                    </td>
                    <td className="px-4 py-3 text-right">
                    <button onClick={() => openEdit(o)} className="font-semibold text-[#0A1F1C]/60 hover:text-[#0A1F1C]">Edit</button>
                    </td>
                </tr>
                ))}
            </tbody>
            </table>
        </div>

        <Pagination paginator={orders} />

        {showCreate && (
            <Modal title="New digital marketing order" onClose={() => setShowCreate(false)}>
            <form onSubmit={submitCreate} className="space-y-3">
                <select value={createForm.data.client_id} onChange={(e) => createForm.setData("client_id", e.target.value)} className="input">
                <option value="">Select client…</option>
                {clients?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <select value={createForm.data.engagement_id} onChange={(e) => createForm.setData("engagement_id", e.target.value)} className="input">
                <option value="">No engagement (standalone)</option>
                {relevantEngagements?.map((e) => <option key={e.id} value={e.id}>{e.reference}</option>)}
                </select>
                <select value={createForm.data.package_id} onChange={(e) => createForm.setData("package_id", e.target.value)} className="input">
                <option value="">Select package…</option>
                {packages?.map((p) => <option key={p.id} value={p.id}>{p.name} — ₦{Number(p.price).toLocaleString()} / {p.billing_cycle}</option>)}
                </select>
                <textarea placeholder="Scope (e.g. 12 posts/month, 2 ad campaigns)" value={createForm.data.scope} onChange={(e) => createForm.setData("scope", e.target.value)} className="input" rows={3} />
                <button disabled={createForm.processing} className="btn-primary">{createForm.processing ? "Creating…" : "Create order"}</button>
            </form>
            </Modal>
        )}

        {editing && (
            <Modal title={`Edit ${editing.reference}`} onClose={() => setEditing(null)}>
            <form onSubmit={submitEdit} className="space-y-3">
                <select value={editForm.data.status} onChange={(e) => editForm.setData("status", e.target.value)} className="input">
                {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
                <select value={editForm.data.advisor_id} onChange={(e) => editForm.setData("advisor_id", e.target.value)} className="input">
                <option value="">Unassigned</option>
                {advisors?.map((a) => <option key={a.id} value={a.id}>{a.user?.name} — {a.title}</option>)}
                </select>
                <textarea placeholder="Scope" value={editForm.data.scope} onChange={(e) => editForm.setData("scope", e.target.value)} className="input" rows={2} />
                <textarea placeholder="Notes" value={editForm.data.notes} onChange={(e) => editForm.setData("notes", e.target.value)} className="input" rows={2} />
                <button disabled={editForm.processing} className="btn-primary">{editForm.processing ? "Saving…" : "Save changes"}</button>
            </form>
            </Modal>
        )}
    </>
  );
}