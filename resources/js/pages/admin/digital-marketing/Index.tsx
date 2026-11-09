import { Head, router, useForm } from "@inertiajs/react";
import ResponsiveTable, { RowActions } from "@/components/responsive-table";
import { useState } from "react";

import Modal from "@/components/admin/modal";
import Pagination from "@/components/admin/pagination";
import { route } from "ziggy-js";
import { vendorsForOrder } from "@/lib/vendors";

const STATUS_OPTIONS = ["pending_payment", "onboarding", "in_progress", "paused", "completed", "cancelled"];
const BILLING_CYCLES = ["one_time", "monthly", "quarterly"];

export default function Index({ orders, filters, clients, engagements, services, advisors, vendors }: { orders: any; filters: any; clients: any[]; engagements: any[]; services: any[]; advisors: any[]; vendors: any[] }) {
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [vendorPick, setVendorPick] = useState<Record<number, string>>({});

  const createForm = useForm({ client_id: "", engagement_id: "", service_id: "", billing_cycle: "monthly", scope: "" });
  const editForm = useForm({ status: "pending_payment", advisor_id: "", scope: "", notes: "" });

  function applyFilter(status: string) {
    router.get(route("admin.digital-marketing.index"), { status }, { preserveState: true });
  }

  // Sends 'status' as the rich workflow value (onboarding/paused/etc.)
  // — DigitalMarketingOrderController::update() maps it to
  // details.sub_status and collapses the top-level status column to its
  // coarse equivalent internally ('completed' passes through as-is).
  function updateStatus(order: any, status: string) {
    router.patch(route("admin.digital-marketing.update", order.id), { status }, { preserveScroll: true });
  }

  function assignVendor(order: any) {
    const vendorId = vendorPick[order.id];
    if (!vendorId) return;
    // "service-order" — not "digital-marketing-order" — every order
    // type now creates a ServiceOrder row.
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
    e.preventDefault();
    createForm.post(route("admin.digital-marketing.store"), {
      onSuccess: () => { createForm.reset(); setShowCreate(false); },
    });
  }

  function openEdit(order: any) {
    if (!order) return;
    editForm.setData({
      status: order.details?.sub_status ?? order.status,
      advisor_id: order.advisor?.id || "",
      scope: order.details?.scope || "",
      notes: order.notes || "",
    });
    setEditing(order);
  }

  function submitEdit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editing) return;
    editForm.patch(route("admin.digital-marketing.update", editing.id), {
      preserveScroll: true,
      onSuccess: () => setEditing(null),
    });
  }

  const relevantEngagements = engagements?.filter((e) => !createForm.data.client_id || e.client_id == createForm.data.client_id);

  return (
    <>
        <Head title="Digital Marketing Orders" />

        <div className="mb-3 md:mb-5">
            <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">Digital Marketing Orders</h1>
            <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
                SEO, social media, and ad management orders placed by clients.
            </p>
        </div>

        <div className="mb-4 flex items-center justify-between gap-3">
            <select value={filters.status || ""} onChange={(e) => applyFilter(e.target.value)} className="input w-auto">
            <option value="">All statuses</option>
            {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <button onClick={() => setShowCreate(true)} className="rounded-xl bg-[#373461] px-3 py-1.5 text-[12.5px] font-semibold text-white md:px-4 md:py-2 md:text-[13.5px]">
            New marketing order
            </button>
        </div>

        <div className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white">
            <ResponsiveTable>
            <thead className="border-b border-[#0A1F1C]/8 bg-[#0A1F1C]/[0.02] text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">
                <tr>
                <th className="px-4 py-3">Reference</th>
                <th className="px-4 py-3">Client</th>
                <th className="px-4 py-3">Service</th>
                <th className="px-4 py-3">Cycle</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Vendor</th>
                <th className="px-4 py-3"></th>
                </tr>
            </thead>
            <tbody>
                {orders?.data.map((o: any) => (
                <tr key={o.id} className="border-b border-[#0A1F1C]/6 last:border-0">
                    <td data-cell="title" className="px-4 py-3 font-medium">{o.reference}</td>
                    <td data-cell="meta" data-label="Client" className="px-4 py-3">{o.client?.name}</td>
                    <td data-cell="meta" data-label="Service" className="px-4 py-3">{o.service?.name}</td>
                    <td data-cell="meta" data-label="Cycle" className="px-4 py-3 text-[#0A1F1C]/50">{o.details?.billing_cycle}</td>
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
                <select value={createForm.data.service_id} onChange={(e) => createForm.setData("service_id", e.target.value)} className="input">
                <option value="">Select service…</option>
                {services?.map((s) => <option key={s.id} value={s.id}>{s.name} — ₦{Number(s.price).toLocaleString()}</option>)}
                </select>
                <select value={createForm.data.billing_cycle} onChange={(e) => createForm.setData("billing_cycle", e.target.value)} className="input">
                {BILLING_CYCLES.map((c) => <option key={c} value={c}>{c.replace("_", " ")}</option>)}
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

Index.layout = {
  breadcrumbs: [
    { title: "Digital marketing", href: "/admin/digital-marketing" },
  ],
};
