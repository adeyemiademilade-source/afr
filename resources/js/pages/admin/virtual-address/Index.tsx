import { Head, Link, router, useForm } from "@inertiajs/react";
import { useState } from "react";
import Modal from "@/components/admin/modal";
import Pagination from "@/components/admin/pagination";
import { route } from "ziggy-js";
import StatusBadge from "@/components/admin/status-badge";

const STATUS_TONE = { pending_payment: "gray", active: "green", expiring_soon: "gold", expired: "red", cancelled: "red" };
const STATUS_OPTIONS = Object.keys(STATUS_TONE);

const CSV_COLUMNS = [
  { key: "reference", label: "Reference" },
  { key: "client", label: "Client" },
  { key: "location", label: "Location" },
  { key: "plan", label: "Plan" },
  { key: "status", label: "Status" },
  { key: "amount", label: "Amount" },
  { key: "paid", label: "Paid" },
  { key: "start_date", label: "Start date" },
  { key: "end_date", label: "End date" },
];

function csvEscape(value: unknown) {
  const str = value === null || value === undefined ? "" : String(value);
  return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
}

// Laravel's `date` cast serializes to a full ISO timestamp
// (e.g. "2026-08-06T00:00:00.000000Z") — this trims it down to dd/mm/yy.
function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const yy = String(date.getFullYear()).slice(-2);
  return `${dd}/${mm}/${yy}`;
}

// <input type="date"> needs yyyy-mm-dd specifically, not a display format.
function toDateInputValue(value: string | null | undefined): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

function toRows(orders: any[]) {
  return orders.map((o) => ({
    reference: o.reference,
    client: o.client?.name ?? "—",
    location: o.location ? `${o.location.name} (${o.location.city})` : "—",
    plan: o.plan,
    status: o.status,
    amount: o.amount,
    paid: o.paid ? "Yes" : "No",
    start_date: formatDate(o.start_date),
    end_date: formatDate(o.end_date),
  }));
}

function downloadBlob(content: string, filename: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function buildPrintableTable(orders: any[], title: string) {
  const rows = toRows(orders);
  const head = CSV_COLUMNS.map((c) => `<th>${c.label}</th>`).join("");
  const body = rows
    .map((r) => `<tr>${CSV_COLUMNS.map((c) => `<td>${r[c.key] ?? "—"}</td>`).join("")}</tr>`)
    .join("");

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>${title}</title>
<style>
  body { font-family: -apple-system, Helvetica, Arial, sans-serif; color: #0A1F1C; padding: 24px; }
  h1 { font-size: 16px; margin-bottom: 4px; }
  p.meta { font-size: 11px; color: #666; margin: 0 0 16px; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; }
  th, td { text-align: left; padding: 6px 8px; border-bottom: 1px solid #ddd; }
  th { text-transform: uppercase; font-size: 10px; letter-spacing: 0.04em; color: #666; }
</style>
</head>
<body>
  <h1>${title}</h1>
  <p class="meta">Generated ${new Date().toLocaleString()} • ${rows.length} order${rows.length === 1 ? "" : "s"}</p>
  <table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>
</body>
</html>`;
}

function AnalyticsCard({ label, value, tone }: { label: string; value: string; tone?: string }) {
  const toneClass = tone === "green" ? "text-[#0B6E4F]" : tone === "gold" ? "text-[#946200]" : tone === "red" ? "text-[#B3261E]" : "text-[#0A1F1C]";
  return (
    <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-4">
      <div className="text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">{label}</div>
      <div className={`mt-1 text-[22px] font-semibold ${toneClass}`}>{value}</div>
    </div>
  );
}

export default function Index({ orders, stats, filters, clients, engagements, packages, locations }: { orders: any; stats: any; filters: any; clients: any[]; engagements: any[]; packages: any[]; locations: any[] }) {
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState(null);

  const createForm = useForm({
    client_id: "", engagement_id: "", package_id: "", location_id: "",
    mail_forwarding_enabled: false, auto_renew: false,
  });
  const editForm = useForm({
    status: "active", location_id: "", start_date: "", end_date: "",
    auto_renew: false, mail_forwarding_enabled: false,
  });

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
      location_id: order.location_id ?? "",
      start_date: toDateInputValue(order.start_date),
      end_date: toDateInputValue(order.end_date),
      auto_renew: order.auto_renew,
      mail_forwarding_enabled: order.mail_forwarding_enabled,
    });
    setEditing(order);
  }

  function submitEdit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editing) return; // Guard clause: If there is no active order being edited, do nothing
    editForm.patch(route("admin.virtual-address.update", editing.id), {
      preserveScroll: true,
      onSuccess: () => setEditing(null),
    });
  }

  function handleExportCSV() {
    const rows = toRows(orders.data);
    const lines = [
      CSV_COLUMNS.map((c) => c.label).join(","),
      ...rows.map((r) => CSV_COLUMNS.map((c) => csvEscape(r[c.key])).join(",")),
    ];
    downloadBlob(lines.join("\n"), `virtual-address-orders-${Date.now()}.csv`, "text/csv;charset=utf-8;");
  }

  function handlePrint() {
    window.print();
  }

  function handleExportPDF() {
    // No PDF library on the frontend — open a clean, print-only document in
    // a new tab and trigger the browser's print dialog, where "Save as PDF"
    // is a native destination. Distinct from Print, which prints the admin
    // page itself via the .print-area rules below.
    const html = buildPrintableTable(orders.data, "Virtual Address Orders");
    const win = window.open("", "_blank");
    if (!win) return;
    win.document.write(html);
    win.document.close();
    win.onload = () => win.print();
  }

  const relevantEngagements = engagements?.filter((e) => !createForm.data.client_id || e.client_id == createForm.data.client_id);
  const selectedPackage = packages?.find((p) => p.id == createForm.data.package_id);

  return (
    <>
        <Head title="Virtual Address Orders" />

        <style>{`
          @media print {
            .no-print { display: none !important; }
            .print-area { border: none !important; }
          }
        `}</style>

        <div className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-5">
          <AnalyticsCard label="Total orders" value={String(stats.total)} />
          <AnalyticsCard label="Active" value={String(stats.active)} tone="green" />
          <AnalyticsCard label="Expiring soon" value={String(stats.expiring_soon)} tone="gold" />
          <AnalyticsCard label="Expired" value={String(stats.expired)} tone="red" />
          <AnalyticsCard label="Revenue collected" value={`₦${Number(stats.revenue).toLocaleString()}`} />
        </div>

        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 no-print">
            <select value={filters.status || ""} onChange={(e) => applyFilter(e.target.value)} className="input w-auto">
            <option value="">All statuses</option>
            {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>

            <div className="flex items-center gap-2">
              <button onClick={handleExportCSV} className="rounded-xl border border-[#0A1F1C]/12 px-3 py-2 text-[13px] font-semibold text-[#0A1F1C]/70 hover:text-[#0A1F1C]">
                Export CSV
              </button>
              <button onClick={handlePrint} className="rounded-xl border border-[#0A1F1C]/12 px-3 py-2 text-[13px] font-semibold text-[#0A1F1C]/70 hover:text-[#0A1F1C]">
                Print
              </button>
              <button onClick={handleExportPDF} className="rounded-xl border border-[#0A1F1C]/12 px-3 py-2 text-[13px] font-semibold text-[#0A1F1C]/70 hover:text-[#0A1F1C]">
                Export PDF
              </button>
              <button onClick={() => setShowCreate(true)} className="rounded-xl bg-[#0F3D2E] px-4 py-2 text-[13.5px] font-semibold text-white">
                New virtual address order
              </button>
            </div>
        </div>

        <div className="print-area overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white">
            <table className="w-full text-left text-[13.5px]">
            <thead className="border-b border-[#0A1F1C]/8 bg-[#0A1F1C]/[0.02] text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">
                <tr>
                <th className="px-4 py-3">Reference</th>
                <th className="px-4 py-3">Client</th>
                <th className="px-4 py-3">Location</th>
                <th className="px-4 py-3">Plan</th>
                <th className="px-4 py-3">End date</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 no-print"></th>
                </tr>
            </thead>
            <tbody>
                {orders.data.map((o) => (
                <tr key={o.id} className="border-b border-[#0A1F1C]/6 last:border-0">
                    <td className="px-4 py-3 font-medium">{o.reference}</td>
                    <td className="px-4 py-3">{o.client?.name}</td>
                    <td className="px-4 py-3">{o.location ? `${o.location.name}, ${o.location.city}` : "—"}</td>
                    <td className="px-4 py-3 capitalize">{o.plan}</td>
                    <td className="px-4 py-3">{formatDate(o.end_date)}</td>
                    <td className="px-4 py-3"><StatusBadge label={o.status} tone={STATUS_TONE[o.status]} /></td>
                    <td className="px-4 py-3 text-right no-print">
                    <div className="flex justify-end gap-2">
                        {(o.status === "expiring_soon" || o.status === "expired") && (
                        <button onClick={() => renew(o)} className="rounded-lg bg-[#EAF4EF] px-2.5 py-1 text-[12px] font-semibold text-[#0B6E4F]">Renew</button>
                        )}
                        <Link href={route("admin.virtual-address.show", o.id)} className="font-semibold text-[#0A1F1C]/60 hover:text-[#0A1F1C]">View</Link>
                        <button onClick={() => openEdit(o)} className="font-semibold text-[#0A1F1C]/60 hover:text-[#0A1F1C]">Edit</button>
                    </div>
                    </td>
                </tr>
                ))}
            </tbody>
            </table>
        </div>

        <div className="no-print">
          <Pagination paginator={orders} />
        </div>

        {showCreate && (
            <Modal title="New virtual address order" onClose={() => setShowCreate(false)}>
            <form onSubmit={submitCreate} className="space-y-3">
                <label className="block text-[13px]">
                  <span className="mb-1 block font-medium text-[#0A1F1C]/70">Client</span>
                  <select value={createForm.data.client_id} onChange={(e) => createForm.setData("client_id", e.target.value)} className="input">
                  <option value="">Select client…</option>
                  {clients?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                  {createForm.errors.client_id && <p className="mt-1 text-[12px] text-[#B3261E]">{createForm.errors.client_id}</p>}
                </label>

                <label className="block text-[13px]">
                  <span className="mb-1 block font-medium text-[#0A1F1C]/70">Engagement</span>
                  <select value={createForm.data.engagement_id} onChange={(e) => createForm.setData("engagement_id", e.target.value)} className="input">
                  <option value="">No engagement (standalone)</option>
                  {relevantEngagements?.map((e) => <option key={e.id} value={e.id}>{e.reference}</option>)}
                  </select>
                </label>

                <label className="block text-[13px]">
                  <span className="mb-1 block font-medium text-[#0A1F1C]/70">Package</span>
                  <select value={createForm.data.package_id} onChange={(e) => createForm.setData("package_id", e.target.value)} className="input">
                  <option value="">Select package…</option>
                  {packages?.map((p) => <option key={p.id} value={p.id}>{p.name} — ₦{Number(p.price).toLocaleString()} / {p.billing_cycle}</option>)}
                  </select>
                  {selectedPackage && (
                    <p className="mt-1 text-[12px] text-[#0A1F1C]/50">
                      Plan will be set to <span className="font-medium">{selectedPackage.billing_cycle}</span>, amount ₦{Number(selectedPackage.price).toLocaleString()}.
                    </p>
                  )}
                  {createForm.errors.package_id && <p className="mt-1 text-[12px] text-[#B3261E]">{createForm.errors.package_id}</p>}
                </label>

                <label className="block text-[13px]">
                  <span className="mb-1 block font-medium text-[#0A1F1C]/70">Location</span>
                  <select value={createForm.data.location_id} onChange={(e) => createForm.setData("location_id", e.target.value)} className="input">
                  <option value="">Unassigned</option>
                  {locations?.map((l) => <option key={l.id} value={l.id}>{l.name} — {l.city}, {l.state}</option>)}
                  </select>
                  {createForm.errors.location_id && <p className="mt-1 text-[12px] text-[#B3261E]">{createForm.errors.location_id}</p>}
                </label>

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
                <label className="block text-[13px]">
                  <span className="mb-1 block font-medium text-[#0A1F1C]/70">Status</span>
                  <select value={editForm.data.status} onChange={(e) => editForm.setData("status", e.target.value)} className="input">
                  {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                  {editForm.errors.status && <p className="mt-1 text-[12px] text-[#B3261E]">{editForm.errors.status}</p>}
                </label>

                <label className="block text-[13px]">
                  <span className="mb-1 block font-medium text-[#0A1F1C]/70">Location</span>
                  <select value={editForm.data.location_id} onChange={(e) => editForm.setData("location_id", e.target.value)} className="input">
                  <option value="">Unassigned</option>
                  {locations?.map((l) => <option key={l.id} value={l.id}>{l.name} — {l.city}, {l.state}</option>)}
                  </select>
                  {editForm.errors.location_id && <p className="mt-1 text-[12px] text-[#B3261E]">{editForm.errors.location_id}</p>}
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block text-[13px]">
                    <span className="mb-1 block font-medium text-[#0A1F1C]/70">Start date</span>
                    <input type="date" value={editForm.data.start_date} onChange={(e) => editForm.setData("start_date", e.target.value)} className="input" />
                  </label>
                  <label className="block text-[13px]">
                    <span className="mb-1 block font-medium text-[#0A1F1C]/70">End date</span>
                    <input type="date" value={editForm.data.end_date} onChange={(e) => editForm.setData("end_date", e.target.value)} className="input" />
                    {editForm.errors.end_date && <p className="mt-1 text-[12px] text-[#B3261E]">{editForm.errors.end_date}</p>}
                  </label>
                </div>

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
