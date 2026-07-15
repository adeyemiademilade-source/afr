import { Head, router, useForm } from "@inertiajs/react";
import { useState } from "react";
import Modal from "@/components/admin/modal";
import Pagination from "@/components/admin/pagination";
import { route } from "ziggy-js";
import AdminLayout from "@/layouts/admin/layout";

const STATUS_OPTIONS = ["pending_payment", "in_progress", "in_review", "revision_requested", "approved", "delivered", "cancelled"];

export default function Index({ orders, filters, clients, engagements, packages }: { orders: any; filters: any; clients: any[]; engagements: any[]; packages: any[] }) {
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState(null);

  const createForm = useForm({ client_id: "", engagement_id: "", package_id: "", brief: "", due_date: "" });
  const editForm = useForm({ status: "pending_payment", notes: "" });

  function applyFilter(status: string) {
    router.get(route("admin.branding-orders.index"), { status }, { preserveState: true });
  }

  function updateStatus(order: any, status: string) {
    router.patch(route("admin.branding-orders.update", order.id), { status }, { preserveScroll: true });
  }

  function submitCreate(e: React.FormEvent<HTMLFormElement>) {
    if(!createForm.data.client_id || !createForm.data.package_id) {
      alert("Please select a client and a package.");
      return;
    }
    e.preventDefault();
    createForm.post(route("admin.branding-orders.store"), {
      onSuccess: () => { createForm.reset(); setShowCreate(false); },
    });
  }

  function openEdit(order: any) {
    editForm.setData({ status: order.status, notes: order.notes || "" });
    setEditing(order);
  }

  function submitEdit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if(!editing) return; // Guard clause: If there is no active order being edited, do nothing
    editForm.patch(route("admin.branding-orders.update", editing.id), {
      preserveScroll: true,
      onSuccess: () => setEditing(null),
    });
  }

  const relevantEngagements = engagements?.filter((e) => !createForm.data.client_id || e.client_id == createForm.data.client_id);

  return (
    <>
        <Head title="Branding Orders" />

        <div className="mb-4 flex items-center justify-between gap-3">
            <select value={filters.status || ""} onChange={(e) => applyFilter(e.target.value)} className="input w-auto">
            <option value="">All statuses</option>
            {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <button onClick={() => setShowCreate(true)} className="rounded-xl bg-[#0F3D2E] px-4 py-2 text-[13.5px] font-semibold text-white">
            New branding order
            </button>
        </div>

        <div className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white">
            <table className="w-full text-left text-[13.5px]">
            <thead className="border-b border-[#0A1F1C]/8 bg-[#0A1F1C]/[0.02] text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">
                <tr>
                <th className="px-4 py-3">Reference</th>
                <th className="px-4 py-3">Client</th>
                <th className="px-4 py-3">Package</th>
                <th className="px-4 py-3">Revisions</th>
                <th className="px-4 py-3">Due</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3"></th>
                </tr>
            </thead>
            <tbody>
                {orders.data.map((o) => (
                <tr key={o.id} className="border-b border-[#0A1F1C]/6 last:border-0">
                    <td className="px-4 py-3 font-medium">{o.reference}</td>
                    <td className="px-4 py-3">{o.client?.name}</td>
                    <td className="px-4 py-3">{o.package?.name}</td>
                    <td className="px-4 py-3">{o.revisions_used} / {o.revisions_included}</td>
                    <td className="px-4 py-3">{o.due_date || "—"}</td>
                    <td className="px-4 py-3">
                    <select value={o.status} onChange={(e) => updateStatus(o, e.target.value)} className="rounded-lg border-none bg-transparent text-[13px] font-semibold">
                        {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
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
            <Modal title="New branding order" onClose={() => setShowCreate(false)}>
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
                {packages?.map((p) => <option key={p.id} value={p.id}>{p.name} — ₦{Number(p.price).toLocaleString()}</option>)}
                </select>
                <textarea placeholder="Design brief" value={createForm.data.brief} onChange={(e) => createForm.setData("brief", e.target.value)} className="input" rows={3} />
                <input type="date" value={createForm.data.due_date} onChange={(e) => createForm.setData("due_date", e.target.value)} className="input" />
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
                <textarea placeholder="Notes" value={editForm.data.notes} onChange={(e) => editForm.setData("notes", e.target.value)} className="input" rows={2} />
                <button disabled={editForm.processing} className="btn-primary">{editForm.processing ? "Saving…" : "Save changes"}</button>
            </form>
            </Modal>
        )}
    </>
  );
}
