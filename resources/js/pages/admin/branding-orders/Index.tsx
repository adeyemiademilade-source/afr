import { Head, router, useForm } from "@inertiajs/react";
import ResponsiveTable, { RowActions } from "@/components/responsive-table";
import { useState } from "react";
import Modal from "@/components/admin/modal";
import Pagination from "@/components/admin/pagination";
import { route } from "ziggy-js";
import { vendorsForOrder } from "@/lib/vendors";

const STATUS_OPTIONS = ["pending_payment", "in_progress", "in_review", "revision_requested", "approved", "delivered", "cancelled"];

// Displays dates as dd/mm/yy. Uses UTC getters since due_date is a plain
// date (no time component) — local-timezone getters could shift the
// displayed day by one depending on the browser's offset from UTC.
function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return "—";
  const dd = String(d.getUTCDate()).padStart(2, "0");
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const yy = String(d.getUTCFullYear()).slice(-2);
  return `${dd}/${mm}/${yy}`;
}

export default function Index({ orders, filters, clients, engagements, services, vendors }: { orders: any; filters: any; clients: any[]; engagements: any[]; services: any[]; vendors: any[] }) {
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [vendorPick, setVendorPick] = useState<Record<number, string>>({});

  const createForm = useForm({ client_id: "", engagement_id: "", service_id: "", brief: "", due_date: "" });
  const editForm = useForm({ status: "pending_payment", notes: "" });

  function applyFilter(status: string) {
    router.get(route("admin.branding-orders.index"), { status }, { preserveState: true });
  }

  // Sends 'status' as the rich workflow value (in_review/approved/etc.)
  // — BrandingOrderController::update() maps it to details.sub_status
  // and collapses the top-level service_orders.status column to its
  // coarse 4-value equivalent internally. Nothing changes here.
  function updateStatus(order: any, status: string) {
    router.patch(route("admin.branding-orders.update", order.id), { status }, { preserveScroll: true });
  }

  function assignVendor(order: any) {
    const vendorId = vendorPick[order.id];
    if (!vendorId) return;
    // "service-order" — not "branding-order" — since every order type
    // now creates a ServiceOrder row; JobAssignmentController's
    // ASSIGNABLE_TYPES whitelist resolves this alias to ServiceOrder::class.
    router.post(
      route("admin.job-assignments.store"),
      { vendor_id: vendorId, assignable_type: "service-order", assignable_id: order.id },
      { preserveScroll: true }
    );
  }

  // Phone-menu version of assignVendor(): the vendor is picked from a sub-menu, so no vendorPick state.
  function assignVendorTo(order: any, vendorId: string | number) {
    router.post(
      route("admin.job-assignments.store"),
      { vendor_id: vendorId, assignable_type: "service-order", assignable_id: order.id },
      { preserveScroll: true }
    );
  }

  function submitCreate(e: React.FormEvent<HTMLFormElement>) {
    if (!createForm.data.client_id || !createForm.data.service_id) {
      alert("Please select a client and a service.");
      return;
    }
    e.preventDefault();
    createForm.post(route("admin.branding-orders.store"), {
      onSuccess: () => { createForm.reset(); setShowCreate(false); },
    });
  }

  function openEdit(order: any) {
    // Prefill from the richer sub_status if one's been set, falling
    // back to the coarse top-level status for a brand new order.
    editForm.setData({ status: order.details?.sub_status ?? order.status, notes: order.notes || "" });
    setEditing(order);
  }

  function submitEdit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editing) return;
    editForm.patch(route("admin.branding-orders.update", editing.id), {
      preserveScroll: true,
      onSuccess: () => setEditing(null),
    });
  }

  const relevantEngagements = engagements?.filter((e) => !createForm.data.client_id || e.client_id == createForm.data.client_id);

  return (
    <>
        <Head title="Branding Orders" />

        <div className="mb-3 md:mb-5">
            <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">Branding Orders</h1>
            <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
                Logo, brand identity, and design orders placed by clients.
            </p>
        </div>

        <div className="mb-4 flex items-center justify-between gap-3">
            <select value={filters.status || ""} onChange={(e) => applyFilter(e.target.value)} className="input w-auto">
            <option value="">All statuses</option>
            {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <button onClick={() => setShowCreate(true)} className="rounded-xl bg-[#373461] px-3 py-1.5 text-[12.5px] font-semibold text-white md:px-4 md:py-2 md:text-[13.5px]">
            New branding order
            </button>
        </div>

        <div className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white">
            <ResponsiveTable>
            <thead className="border-b border-[#0A1F1C]/8 bg-[#0A1F1C]/[0.02] text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">
                <tr>
                <th className="px-4 py-3">Reference</th>
                <th className="px-4 py-3">Client</th>
                <th className="px-4 py-3">Service</th>
                <th className="px-4 py-3">Revisions</th>
                <th className="px-4 py-3">Due</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Vendor</th>
                <th className="px-4 py-3"></th>
                </tr>
            </thead>
            <tbody>
                {orders.data.map((o: any) => (
                <tr key={o.id} className="border-b border-[#0A1F1C]/6 last:border-0">
                    <td data-cell="title" className="px-4 py-3 font-medium">{o.reference}</td>
                    <td data-cell="meta" data-label="Client" className="px-4 py-3">{o.client?.name}</td>
                    <td data-cell="meta" data-label="Service" className="px-4 py-3">{o.service?.name}</td>
                    <td data-cell="meta" data-label="Revisions" className="px-4 py-3">{o.details?.revisions_used ?? 0} / {o.details?.revisions_included ?? 2}</td>
                    <td data-cell="meta" data-label="Due" className="px-4 py-3">{formatDate(o.details?.due_date)}</td>
                    <td data-cell="status" className="px-4 py-3">
                    <select
                        value={o.details?.sub_status ?? o.status}
                        onChange={(e) => updateStatus(o, e.target.value)}
                        className="hidden rounded-lg border-none bg-transparent text-[13px] font-semibold md:block"
                    >
                        {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                    {/* Phones show the status read-only; it is changed from the "⋯" menu. */}
                    <span className="font-semibold capitalize md:hidden">{(o.details?.sub_status ?? o.status).replace(/_/g, " ")}</span>
                    </td>
                    <td data-cell="meta" data-label="Vendor" className="px-4 py-3">
                    {o.vendor_assignment ? (
                        <span className="text-[12.5px] text-[#0A1F1C]/70">
                        {o.vendor_assignment.vendor?.name}
                        <span className="ml-1 text-[#0A1F1C]/40">({o.vendor_assignment.status})</span>
                        </span>
                    ) : (
                        <>
                        <span className="text-[12.5px] text-[#0A1F1C]/40 md:hidden">Not assigned</span>
                        <div className="hidden items-center gap-1.5 md:flex">
                        <select
                            value={vendorPick[o.id] || ""}
                            onChange={(e) => setVendorPick({ ...vendorPick, [o.id]: e.target.value })}
                            className="rounded-lg border border-[#0A1F1C]/15 px-1.5 py-1 text-[12px]"
                        >
                            <option value="">Assign…</option>
                            {vendorsForOrder(vendors, o).map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
                        </select>
                        <button
                            onClick={() => assignVendor(o)}
                            disabled={!vendorPick[o.id]}
                            className="text-[12px] font-medium text-blue-600 hover:underline disabled:text-[#0A1F1C]/20"
                        >
                            Go
                        </button>
                        </div>
                        </>
                    )}
                    </td>
                    <td data-cell="actions" className="px-4 py-3 text-right">
                    <RowActions
                        label={`Actions for ${o.reference}`}
                        actions={[
                            { label: "Edit", onClick: () => openEdit(o) },
                            {
                                label: "Change status",
                                only: "mobile",
                                children: STATUS_OPTIONS.map((st) => ({
                                    label: st.replace(/_/g, " "),
                                    disabled: st === (o.details?.sub_status ?? o.status),
                                    onClick: () => updateStatus(o, st),
                                })),
                            },
                            {
                                label: "Assign vendor",
                                only: "mobile",
                                hidden: !!o.vendor_assignment || !vendorsForOrder(vendors, o).length,
                                children: vendorsForOrder(vendors, o).map((v: any) => ({
                                    label: v.name,
                                    onClick: () => assignVendorTo(o, v.id),
                                })),
                            },
                        ]}
                    />
                    </td>
                </tr>
                ))}
            </tbody>
            </ResponsiveTable>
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
                <select value={createForm.data.service_id} onChange={(e) => createForm.setData("service_id", e.target.value)} className="input">
                <option value="">Select service…</option>
                {services?.map((s) => <option key={s.id} value={s.id}>{s.name} — ₦{Number(s.price).toLocaleString()}</option>)}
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

Index.layout = {
  breadcrumbs: [
    { title: "Branding orders", href: "/admin/branding-orders" },
  ],
};
