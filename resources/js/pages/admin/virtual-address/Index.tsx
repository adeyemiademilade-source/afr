import { Head, router, useForm } from "@inertiajs/react";
import { useState } from "react";
import Modal from "@/components/admin/modal";
import Pagination from "@/components/admin/pagination";
import { route } from "ziggy-js";
import StatusBadge from "@/components/admin/status-badge";


const STATUS_TONE = { pending_payment: "gray", active: "green", expiring_soon: "gold", expired: "red", cancelled: "red" };
const STATUS_OPTIONS = Object.keys(STATUS_TONE);

export default function Index({ orders, filters, clients, engagements, packages }: { orders: any; filters: any; clients: any[]; engagements: any[]; packages: any[] }) {
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState(null);

  const createForm = useForm({
    client_id: "", engagement_id: "", package_id: "",
    address_line: "", city: "", state: "",
    mail_forwarding_enabled: false, auto_renew: false,
  });
  const editForm = useForm({ status: "active", start_date: "", end_date: "", auto_renew: false, mail_forwarding_enabled: false });

  function applyFilter(status: string) {
    router.get(route("admin.virtual-address.index"), { status }, { preserveState: true });
  }

  function renew(order: any) {
    router.patch(route("admin.virtual-address.renew", order.id), {}, { preserveScroll: true });
  }

  function submitCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    createForm.post(route("admin.virtual-address.store"), {
      onSuccess: () => { createForm.reset(); setShowCreate(false); },
    });
  }

  function openEdit(order: any) {
    editForm.setData({
      status: order.status,
      start_date: order.start_date || "",
      end_date: order.end_date || "",
      auto_renew: order.auto_renew,
      mail_forwarding_enabled: order.mail_forwarding_enabled,
    });
    setEditing(order);
  }

  function submitEdit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if(!editing) return; // Guard clause: If there is no active order being edited, do nothing
    editForm.patch(route("admin.virtual-address.update", editing.id), {
      preserveScroll: true,
      onSuccess: () => setEditing(null),
    });
  }

  const relevantEngagements = engagements?.filter((e) => !createForm.data.client_id || e.client_id == createForm.data.client_id);

  return (
    <>
        <Head title="Virtual Address Orders" />

        <div className="mb-4 flex items-center justify-between gap-3">
            <select value={filters.status || ""} onChange={(e) => applyFilter(e.target.value)} className="input w-auto">
            <option value="">All statuses</option>
            {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <button onClick={() => setShowCreate(true)} className="rounded-xl bg-[#0F3D2E] px-4 py-2 text-[13.5px] font-semibold text-white">
            New virtual address order
            </button>
        </div>

        <div className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white">
            <table className="w-full text-left text-[13.5px]">
            <thead className="border-b border-[#0A1F1C]/8 bg-[#0A1F1C]/[0.02] text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">
                <tr>
                <th className="px-4 py-3">Reference</th>
                <th className="px-4 py-3">Client</th>
                <th className="px-4 py-3">Address</th>
                <th className="px-4 py-3">End date</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3"></th>
                </tr>
            </thead>
            <tbody>
                {orders.data.map((o) => (
                <tr key={o.id} className="border-b border-[#0A1F1C]/6 last:border-0">
                    <td className="px-4 py-3 font-medium">{o.reference}</td>
                    <td className="px-4 py-3">{o.client?.name}</td>
                    <td className="px-4 py-3">{o.address_line ? `${o.address_line}, ${o.city}` : "—"}</td>
                    <td className="px-4 py-3">{o.end_date || "—"}</td>
                    <td className="px-4 py-3"><StatusBadge label={o.status} tone={STATUS_TONE[o.status]} /></td>
                    <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-2">
                        {(o.status === "expiring_soon" || o.status === "expired") && (
                        <button onClick={() => renew(o)} className="rounded-lg bg-[#EAF4EF] px-2.5 py-1 text-[12px] font-semibold text-[#0B6E4F]">Renew</button>
                        )}
                        <button onClick={() => openEdit(o)} className="font-semibold text-[#0A1F1C]/60 hover:text-[#0A1F1C]">Edit</button>
                    </div>
                    </td>
                </tr>
                ))}
            </tbody>
            </table>
        </div>

        <Pagination paginator={orders} />

        {showCreate && (
            <Modal title="New virtual address order" onClose={() => setShowCreate(false)}>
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
                <input placeholder="Address line" value={createForm.data.address_line} onChange={(e) => createForm.setData("address_line", e.target.value)} className="input" />
                <input placeholder="City" value={createForm.data.city} onChange={(e) => createForm.setData("city", e.target.value)} className="input" />
                <input placeholder="State" value={createForm.data.state} onChange={(e) => createForm.setData("state", e.target.value)} className="input" />
                <label className="flex items-center gap-2 text-[13px]">
                <input type="checkbox" checked={createForm.data.mail_forwarding_enabled} onChange={(e) => createForm.setData("mail_forwarding_enabled", e.target.checked)} />
                Mail forwarding enabled
                </label>
                <label className="flex items-center gap-2 text-[13px]">
                <input type="checkbox" checked={createForm.data.auto_renew} onChange={(e) => createForm.setData("auto_renew", e.target.checked)} />
                Auto-renew
                </label>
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
                <input type="date" value={editForm.data.start_date} onChange={(e) => editForm.setData("start_date", e.target.value)} className="input" />
                <input type="date" value={editForm.data.end_date} onChange={(e) => editForm.setData("end_date", e.target.value)} className="input" />
                <label className="flex items-center gap-2 text-[13px]">
                <input type="checkbox" checked={editForm.data.mail_forwarding_enabled} onChange={(e) => editForm.setData("mail_forwarding_enabled", e.target.checked)} />
                Mail forwarding enabled
                </label>
                <label className="flex items-center gap-2 text-[13px]">
                <input type="checkbox" checked={editForm.data.auto_renew} onChange={(e) => editForm.setData("auto_renew", e.target.checked)} />
                Auto-renew
                </label>
                <button disabled={editForm.processing} className="btn-primary">{editForm.processing ? "Saving…" : "Save changes"}</button>
            </form>
            </Modal>
        )}
    </>
  );
}
