import { Head, router, useForm } from "@inertiajs/react";
import ResponsiveTable, { RowMenu } from "@/components/responsive-table";
import { useState } from "react";
import Modal from "@/components/admin/modal";
import Pagination from "@/components/admin/pagination";
import { route } from "ziggy-js";
import StatusBadge from "@/components/admin/status-badge";
import AdminLayout from "@/layouts/admin/layout";

const STATUS_TONE = { upcoming: "gray", due_soon: "gold", overdue: "red", completed: "green" };
const TYPES = ["annual_returns", "vat_return", "paye_remittance", "tcc_renewal", "other"];

export default function Index({ obligations, filters, clients, engagements }: { obligations: any; filters: any; clients: any[]; engagements: any[] }) {
  const [showCreate, setShowCreate] = useState(false);
  const createForm = useForm({ client_id: "", engagement_id: "", type: TYPES[0], due_date: "", notes: "" });

  function applyFilter(status: string) {
    router.get(route("admin.compliance.index"), { status }, { preserveState: true });
  }

  function markDone(obligation: any) {
    router.patch(route("admin.compliance.mark-done", obligation.id), {}, { preserveScroll: true });
  }

  function sendReminder(obligation: any) {
    router.post(route("admin.compliance.send-reminder", obligation.id), {}, { preserveScroll: true });
  }

  function submitCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    createForm.post(route("admin.compliance.store"), {
      onSuccess: () => { createForm.reset(); setShowCreate(false); },
    });
  }

  const relevantEngagements = engagements?.filter((e) => !createForm.data.client_id || e.client_id == createForm.data.client_id);

  return (
    <>
        <Head title="Compliance" />

        <div className="mb-3 md:mb-5">
            <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">Compliance</h1>
            <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
                Track recurring filing and regulatory obligations for client engagements.
            </p>
        </div>

        <div className="mb-4 flex items-center justify-between gap-3">
            <select value={filters.status || ""} onChange={(e) => applyFilter(e.target.value)} className="input w-auto">
            <option value="">All statuses</option>
            {Object.keys(STATUS_TONE).map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <button onClick={() => setShowCreate(true)} className="rounded-xl bg-[#373461] px-3 py-1.5 text-[12.5px] font-semibold text-white md:px-4 md:py-2 md:text-[13.5px]">
            Add obligation
            </button>
        </div>

        <div className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white">
            <ResponsiveTable>
            <thead className="border-b border-[#0A1F1C]/8 bg-[#0A1F1C]/[0.02] text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">
                <tr>
                <th className="px-4 py-3">Reference</th>
                <th className="px-4 py-3">Client</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Source</th>
                <th className="px-4 py-3">Due date</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Reminders</th>
                <th className="px-4 py-3"></th>
                </tr>
            </thead>
            <tbody>
                {obligations.data.map((o) => (
                <tr key={o.id} className="border-b border-[#0A1F1C]/6 last:border-0">
                    <td data-cell="title" className="px-4 py-3 font-medium">{o.reference}</td>
                    <td data-cell="meta" data-label="Client" className="px-4 py-3">{o.client?.name}</td>
                    <td data-cell="meta" data-label="Type" className="px-4 py-3 capitalize">{o.type.replace("_", " ")}</td>
                    <td data-cell="meta" data-label="Source" className="px-4 py-3 text-[#0A1F1C]/50">
                    {/* Auto-generated obligations (see
                        ComplianceObligationGenerator) carry the specific
                        filing that produced them; manually-added ones
                        just show the engagement, or nothing at all. */}
                    {o.service_order?.service?.name
                      ? o.service_order.service.name
                      : o.engagement?.reference ?? "—"}
                    </td>
                    <td data-cell="meta" data-label="Due date" className="px-4 py-3">{o.due_date}</td>
                    <td data-cell="status" className="px-4 py-3"><StatusBadge label={o.status} tone={STATUS_TONE[o.status]} /></td>
                    <td data-cell="meta" data-label="Reminders" className="px-4 py-3">{o.reminder_count}</td>
                    <td data-cell="actions" className="px-4 py-3 text-right">
                    {o.status !== "completed" && (
                        <div className="hidden justify-end gap-2 md:flex">
                        <button onClick={() => sendReminder(o)} className="rounded-lg bg-[#FBF3E1] px-2.5 py-1 text-[12px] font-semibold text-[#8A6D1D]">Send Reminder</button>
                        <button onClick={() => markDone(o)} className="rounded-lg bg-[#EAE9F4] px-2.5 py-1 text-[12px] font-semibold text-[#373461]">Mark done</button>
                        </div>
                    )}
                    {/* Phones: both actions live in the "⋯" menu. */}
                    <RowMenu
                        label={`Actions for ${o.reference}`}
                        actions={[
                            { label: "Send reminder", hidden: o.status === "completed", onClick: () => sendReminder(o) },
                            { label: "Mark done", hidden: o.status === "completed", onClick: () => markDone(o) },
                        ]}
                    />
                    </td>
                </tr>
                ))}
            </tbody>
            </ResponsiveTable>
        </div>

        <Pagination paginator={obligations} />

        {showCreate && (
            <Modal title="Add compliance obligation" onClose={() => setShowCreate(false)}>
            <form onSubmit={submitCreate} className="space-y-3">
                <select value={createForm.data.client_id} onChange={(e) => createForm.setData("client_id", e.target.value)} className="input">
                <option value="">Select client…</option>
                {clients?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <select value={createForm.data.engagement_id} onChange={(e) => createForm.setData("engagement_id", e.target.value)} className="input">
                <option value="">No specific engagement</option>
                {relevantEngagements?.map((e) => <option key={e.id} value={e.id}>{e.reference}</option>)}
                </select>
                <select value={createForm.data.type} onChange={(e) => createForm.setData("type", e.target.value)} className="input">
                {TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
                <input type="date" value={createForm.data.due_date} onChange={(e) => createForm.setData("due_date", e.target.value)} className="input" />
                <textarea placeholder="Notes" value={createForm.data.notes} onChange={(e) => createForm.setData("notes", e.target.value)} className="input" rows={2} />
                <button disabled={createForm.processing} className="btn-primary">{createForm.processing ? "Creating…" : "Create obligation"}</button>
            </form>
            </Modal>
        )}
    </>
  );
}

Index.layout = {
  breadcrumbs: [
    { title: "Compliance", href: "/admin/compliance-obligations" },
  ],
};
