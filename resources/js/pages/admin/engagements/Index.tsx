import { Head, Link, router, useForm } from "@inertiajs/react";
import { attentionRow, attentionTitle } from "@/components/attention";
import { useState } from "react";
import Modal from "@/components/admin/modal";
import Pagination from "@/components/admin/pagination";
import StatusBadge from "@/components/admin/status-badge";
import ResponsiveTable, { RowActions } from "@/components/responsive-table";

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
const STATUS_TONE: Record<string, string> = { pending_payment: "gold", in_progress: "blue", completed: "green", cancelled: "gray" };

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
  // Why the assign-advisor endpoint refused (unverified / at capacity), shown in the edit modal.
  const [assignError, setAssignError] = useState<string | null>(null);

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

  // Phone-menu version of assignVendor(): the vendor is chosen from a sub-menu, so no vendorPick state.
  function assignVendorTo(engagement: any, vendorId: string | number) {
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
    setAssignError(null);
    setEditing(engagement);
  }

  function submitEdit(e: any) {
    e.preventDefault();
    if(!editing) return; // Guard clause: If there is no active client being edited, do nothing
    
    setAssignError(null);

    const saveRest = () =>
      editForm.patch(route("admin.engagements.update", editing.id), {
        preserveScroll: true,
        onSuccess: () => setEditing(null),
      });

    // Advisor reassignment goes through its own verified/capacity-checked
    // endpoint; everything else goes through the general update endpoint.
    // The rest is only saved once the assignment is accepted, so a refusal
    // ("at capacity", "not verified") keeps the modal open and shows why.
    if (editForm.data.advisor_id && editForm.data.advisor_id !== (editing.advisor?.id || "")) {
      router.patch(route("admin.engagements.assign-advisor", editing.id), { advisor_id: editForm.data.advisor_id }, {
        preserveScroll: true,
        onSuccess: saveRest,
        onError: (errors: Record<string, string>) => setAssignError(errors.advisor_id ?? "This advisor can't be assigned right now."),
      });
      return;
    }

    saveRest();
  }

  const rows = view === "board" ? [] : (engagements?.data || []);

  return (
    <>
        <Head title="Engagements" />

        <div className="mb-3 md:mb-5">
            <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">Engagements</h1>
            <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
                Active client engagements and their SLA status, from kickoff through delivery.
            </p>
        </div>

        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 md:mb-4 md:gap-3">
            <div className="contents md:flex md:flex-wrap md:gap-3">
            <select value={filters?.status || ""} onChange={(e) => applyFilters({ status: e.target.value })} className="input min-w-[8.5rem] flex-1 py-1.5 text-[12.5px] md:w-auto md:min-w-0 md:flex-none md:py-2 md:text-[13.5px]">
                <option value="">All statuses</option>
                {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <select value={filters?.sla_status || ""} onChange={(e) => applyFilters({ sla_status: e.target.value })} className="input min-w-[8.5rem] flex-1 py-1.5 text-[12.5px] md:w-auto md:min-w-0 md:flex-none md:py-2 md:text-[13.5px]">
                <option value="">All SLA</option>
                {SLA_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <button onClick={() => setShowCreate(true)} className="flex-1 whitespace-nowrap rounded-xl bg-[#373461] px-3 py-1.5 text-[12.5px] font-semibold text-white md:flex-none md:px-4 md:py-2 md:text-[13.5px]">
                New engagement
            </button>
            </div>

            <div className="flex overflow-hidden rounded-xl border border-[#0A1F1C]/12">
            <button onClick={() => setView("list")} className={`px-3 py-1.5 text-[12px] font-semibold md:px-3.5 md:py-2 md:text-[13px] ${view !== "board" ? "bg-[#373461] text-white" : "bg-white text-[#0A1F1C]/50"}`}>List</button>
            <button onClick={() => setView("board")} className={`px-3 py-1.5 text-[12px] font-semibold md:px-3.5 md:py-2 md:text-[13px] ${view === "board" ? "bg-[#373461] text-white" : "bg-white text-[#0A1F1C]/50"}`}>Board</button>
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
                <ResponsiveTable>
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
                    <tr key={e.id} title={attentionTitle(e)} className={`border-b border-[#0A1F1C]/6 last:border-0 ${attentionRow(e)}`}>
                        <td data-cell="title" className="px-4 py-3 font-medium">
                        <Link href={route("admin.engagements.show", e.id)} className="hover:underline">
                            {e.reference}
                        </Link>
                        </td>
                        <td data-cell="meta" data-label="Client" className="px-4 py-3">{e.client?.name}</td>
                        <td data-cell="meta" data-label="Package" className="px-4 py-3">{e.package?.name}</td>
                        <td data-cell="hidden" className="px-4 py-3">{e.advisor?.user?.name || "Unassigned"}</td>
                        <td data-cell="status" className="px-4 py-3">
                        {/* Setting this bulk-applies the coarse status to every
                            non-cancelled ServiceOrder under the engagement —
                            see Admin\EngagementController::update(). Per-filing
                            status lives on the individual ServiceOrder. */}
                        <select value={e.status} onChange={(ev) => updateStatus(e, ev.target.value)} className="hidden rounded-lg border-none bg-transparent text-[13px] font-semibold text-[#0A1F1C]/70 md:block">
                            {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
                        </select>
                        {/* Phones show the status read-only; it is changed from the "⋯" menu. */}
                        <span className="md:hidden"><StatusBadge label={e.status.replace(/_/g, " ")} tone={STATUS_TONE[e.status] ?? "gray"} /></span>
                        </td>
                        <td data-cell="meta" data-label="SLA" className="px-4 py-3"><StatusBadge label={e.sla_status} tone={SLA_TONE[e.sla_status as keyof typeof SLA_TONE]} /></td>
                        <td data-cell="meta" data-label="Amount" className="px-4 py-3">₦{Number(e.amount).toLocaleString()}</td>
                        <td data-cell="meta" data-label="Vendor" className="px-4 py-3">
                        {e.vendor_assignment ? (
                            <span className="text-[12.5px] text-[#0A1F1C]/70">
                            {e.vendor_assignment.vendor?.name}
                            <span className="ml-1 text-[#0A1F1C]/40">({e.vendor_assignment.status})</span>
                            </span>
                        ) : (
                            <>
                            <span className="text-[12.5px] text-[#0A1F1C]/40 md:hidden">Not assigned</span>
                            <div className="hidden items-center gap-1.5 md:flex">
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
                            </>
                        )}
                        </td>
                        <td data-cell="actions" className="px-4 py-3 text-right">
                        <RowActions
                            label={`Actions for ${e.reference}`}
                            actions={[
                                { label: "View", href: route("admin.engagements.show", e.id), only: "mobile" },
                                { label: "Edit", onClick: () => openEdit(e) },
                                {
                                    label: "Change status",
                                    only: "mobile",
                                    children: STATUS_OPTIONS.map((st) => ({
                                        label: st.replace(/_/g, " "),
                                        disabled: st === e.status,
                                        onClick: () => updateStatus(e, st),
                                    })),
                                },
                                {
                                    label: "Assign vendor",
                                    only: "mobile",
                                    hidden: !!e.vendor_assignment || !vendors?.length,
                                    children: (vendors ?? []).map((v: any) => ({
                                        label: v.name,
                                        onClick: () => assignVendorTo(e, v.id),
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
                {createForm.errors.advisor_id && <p className="text-[12px] text-[#B3401F]">{createForm.errors.advisor_id}</p>}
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
                {assignError && <p className="text-[12px] text-[#B3401F]">{assignError}</p>}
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

Index.layout = {
  breadcrumbs: [
    { title: "Engagements", href: "/admin/engagements" },
  ],
};
