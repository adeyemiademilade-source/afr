import { Head, Link, router, useForm } from "@inertiajs/react";
import { useState } from "react";
import Modal from "@/components/admin/modal";
import Pagination from "@/components/admin/pagination";
import StatusBadge from "@/components/admin/status-badge";

import { route } from "ziggy-js";

import Board from "@/components/admin/board";

// Coarse rollup status only (pending_payment/in_progress/completed/
// cancelled) — matches ServiceOrder.status now that Engagement.status is
// derived from its serviceOrders. The richer CAC-specific stage (e.g.
// cac_submitted, cac_approved) lives per-order in ServiceOrder.details.
// sub_status and is managed from the ServiceOrder admin tooling, not here.
const STATUS_OPTIONS = ["pending_payment", "in_progress", "completed", "cancelled"];
const SLA_OPTIONS = ["on_track", "at_risk", "breached"];
const SLA_TONE = { on_track: "green", at_risk: "gold", breached: "red" };

export default function Index({ 
  engagements, 
  boardEngagements, 
  view, 
  filters, 
  clients = [],     // Added default fallback array
  advisors = [],    // Added default fallback array
  packages = [],    // Added default fallback array
  vendors = [],     // Vendors eligible for job assignment
}: { 
  engagements: any; 
  boardEngagements: any; 
  view: string; 
  filters: any; 
  clients?: any[]; 
  advisors?: any[]; 
  packages?: any[];
  vendors?: any[];
}) {
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [vendorPick, setVendorPick] = useState<Record<number, string>>({});

  // documents_required dropped from creation — it's per-ServiceOrder now,
  // set once an advisor scopes each individual filing, not a single count
  // chosen up front for the whole engagement.
  const createForm = useForm({ client_id: "", advisor_id: "", package_id: "", notes: "" });
  const editForm = useForm({ advisor_id: "", sla_status: "on_track", notes: "" });

  function applyFilters(next = {}) {
    router.get(route("admin.engagements.index"), { ...filters, view, ...next }, { preserveState: true });
  }

  function setView(nextView: string) {
    router.get(route("admin.engagements.index"), { ...filters, view: nextView }, { preserveState: true });
  }

  function updateStatus(engagement: any, status: string) {
    router.patch(route("admin.engagements.update", engagement.id), { status }, { preserveScroll: true });
  }

  function assignVendor(engagement: any) {
    const vendorId = vendorPick[engagement.id];
    if (!vendorId) return;
    router.post(
      route("admin.job-assignments.store"),
      { vendor_id: vendorId, assignable_type: "engagement", assignable_id: engagement.id },
      { preserveScroll: true }
    );
  }

  function submitCreate(e: any) {
    e.preventDefault();
    createForm.post(route("admin.engagements.store"), {
      onSuccess: () => { createForm.reset(); setShowCreate(false); },
    });
  }

  function openEdit(engagement: any) {
    if(!engagement) return; // Guard clause: If there is no engagement provided, do nothing
    editForm.setData({
      advisor_id: engagement.advisor?.id || "",
      sla_status: engagement.sla_status,
      notes: engagement.notes || "",
    });
    setEditing(engagement);
  }

  function submitEdit(e: any) {
    e.preventDefault();
    if(!editing) return; // Guard clause: If there is no active client being edited, do nothing
    
    // Advisor reassignment goes through its own capacity-checked endpoint;
    // everything else goes through the general update endpoint.
    if (editForm.data.advisor_id && editForm.data.advisor_id !== (editing.advisor?.id || "")) {
      router.patch(route("admin.engagements.assign-advisor", editing.id), { advisor_id: editForm.data.advisor_id }, { preserveScroll: true });
    }

    editForm.patch(route("admin.engagements.update", editing.id), {
      preserveScroll: true,
      onSuccess: () => setEditing(null),
    });
  }

  const rows = view === "board" ? [] : (engagements?.data || []);

  return (
    <>
        <Head title="Engagements" />

        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-3">
            <select value={filters?.status || ""} onChange={(e) => applyFilters({ status: e.target.value })} className="input w-auto">
                <option value="">All statuses</option>
                {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <select value={filters?.sla_status || ""} onChange={(e) => applyFilters({ sla_status: e.target.value })} className="input w-auto">
                <option value="">All SLA</option>
                {SLA_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <button onClick={() => setShowCreate(true)} className="rounded-xl bg-[#373461] px-4 py-2 text-[13.5px] font-semibold text-white">
                New engagement
            </button>
            </div>

            <div className="flex overflow-hidden rounded-xl border border-[#0A1F1C]/12">
            <button onClick={() => setView("list")} className={`px-3.5 py-2 text-[13px] font-semibold ${view !== "board" ? "bg-[#373461] text-white" : "bg-white text-[#0A1F1C]/50"}`}>List</button>
            <button onClick={() => setView("board")} className={`px-3.5 py-2 text-[13px] font-semibold ${view === "board" ? "bg-[#373461] text-white" : "bg-white text-[#0A1F1C]/50"}`}>Board</button>
            </div>
        </div>

        {view === "board" ? (
            // Board cards show the assigned vendor (read-only) — assigning
            // a vendor still happens from list view's picker below, since
            // there's no natural spot for a dropdown+button on a drag card.
            <Board engagements={boardEngagements} />
        ) : (
            <>
            <div className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white">
                <table className="w-full text-left text-[13.5px]">
                <thead className="border-b border-[#0A1F1C]/8 bg-[#0A1F1C]/[0.02] text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">
                    <tr>
                    <th className="px-4 py-3">Reference</th>
                    <th className="px-4 py-3">Client</th>
                    <th className="px-4 py-3">Package</th>
                    <th className="px-4 py-3">Advisor</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">SLA</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Vendor</th>
                    <th className="px-4 py-3"></th>
                    </tr>
                </thead>
                <tbody>
                    {rows.map((e) => (
                    <tr key={e.id} className="border-b border-[#0A1F1C]/6 last:border-0">
                        <td className="px-4 py-3 font-medium">{e.reference}</td>
                        <td className="px-4 py-3">{e.client?.name}</td>
                        <td className="px-4 py-3">{e.package?.name}</td>
                        <td className="px-4 py-3">{e.advisor?.user?.name || "Unassigned"}</td>
                        <td className="px-4 py-3">
                        {/* Setting this bulk-applies the coarse status to every
                            non-cancelled ServiceOrder under the engagement —
                            see Admin\EngagementController::update(). Per-filing
                            status lives on the individual ServiceOrder. */}
                        <select value={e.status} onChange={(ev) => updateStatus(e, ev.target.value)} className="rounded-lg border-none bg-transparent text-[13px] font-semibold text-[#0A1F1C]/70">
                            {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
                        </select>
                        </td>
                        <td className="px-4 py-3"><StatusBadge label={e.sla_status} tone={SLA_TONE[e.sla_status as keyof typeof SLA_TONE]} /></td>
                        <td className="px-4 py-3">₦{Number(e.amount).toLocaleString()}</td>
                        <td className="px-4 py-3">
                        {e.vendor_assignment ? (
                            <span className="text-[12.5px] text-[#0A1F1C]/70">
                            {e.vendor_assignment.vendor?.name}
                            <span className="ml-1 text-[#0A1F1C]/40">({e.vendor_assignment.status})</span>
                            </span>
                        ) : (
                            <div className="flex items-center gap-1.5">
                            <select
                                value={vendorPick[e.id] || ""}
                                onChange={(ev) => setVendorPick({ ...vendorPick, [e.id]: ev.target.value })}
                                className="rounded-lg border border-[#0A1F1C]/15 px-1.5 py-1 text-[12px]"
                            >
                                <option value="">Assign…</option>
                                {vendors?.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
                            </select>
                            <button
                                onClick={() => assignVendor(e)}
                                disabled={!vendorPick[e.id]}
                                className="text-[12px] font-medium text-blue-600 hover:underline disabled:text-[#0A1F1C]/20"
                            >
                                Go
                            </button>
                            </div>
                        )}
                        </td>
                        <td className="px-4 py-3 text-right">
                        <button onClick={() => openEdit(e)} className="font-semibold text-[#0A1F1C]/60 hover:text-[#0A1F1C]">Edit</button>
                        </td>
                    </tr>
                    ))}
                </tbody>
                </table>
            </div>

            <Pagination paginator={engagements} />
            </>
        )}

        {showCreate && (
            <Modal title="New engagement" onClose={() => setShowCreate(false)}>
            <form onSubmit={submitCreate} className="space-y-3">
                <select value={createForm.data.client_id} onChange={(e) => createForm.setData("client_id", e.target.value)} className="input">
                <option value="">Select client…</option>
                {clients?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <select value={createForm.data.package_id} onChange={(e) => createForm.setData("package_id", e.target.value)} className="input">
                <option value="">Select package…</option>
                {packages?.map((p) => <option key={p.id} value={p.id}>{p.name} — ₦{Number(p.price).toLocaleString()}</option>)}
                </select>
                <select value={createForm.data.advisor_id} onChange={(e) => createForm.setData("advisor_id", e.target.value)} className="input">
                <option value="">Unassigned</option>
                {advisors?.map((a) => <option key={a.id} value={a.id}>{a.user?.name} — {a.title}</option>)}
                </select>
                <textarea placeholder="Notes" value={createForm.data.notes} onChange={(e) => createForm.setData("notes", e.target.value)} className="input" rows={2} />
                <button disabled={createForm.processing} className="btn-primary">{createForm.processing ? "Creating…" : "Create engagement"}</button>
            </form>
            </Modal>
        )}

        {editing && (
            <Modal title={`Edit ${editing.reference}`} onClose={() => setEditing(null)}>
            <form onSubmit={submitEdit} className="space-y-3">
                <select value={editForm.data.advisor_id} onChange={(e) => editForm.setData("advisor_id", e.target.value)} className="input">
                <option value="">Unassigned</option>
                {advisors?.map((a) => <option key={a.id} value={a.id}>{a.user?.name} — {a.title}</option>)}
                </select>
                <select value={editForm.data.sla_status} onChange={(e) => editForm.setData("sla_status", e.target.value)} className="input">
                {SLA_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
                <textarea placeholder="Notes" value={editForm.data.notes} onChange={(e) => editForm.setData("notes", e.target.value)} className="input" rows={2} />
                <button disabled={editForm.processing} className="btn-primary">{editForm.processing ? "Saving…" : "Save changes"}</button>
            </form>
            </Modal>
        )}
    </>
  );
}