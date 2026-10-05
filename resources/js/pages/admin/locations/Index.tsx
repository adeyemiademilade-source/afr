import { Head, router, useForm } from "@inertiajs/react";
import ResponsiveTable, { RowActions } from "@/components/responsive-table";
import { useState } from "react";
import Modal from "@/components/admin/modal";
import Pagination from "@/components/admin/pagination";
import { route } from "ziggy-js";
import StatusBadge from "@/components/admin/status-badge";

const STATUS_TONE = { active: "green", inactive: "gray" };

const NIGERIAN_STATES = [
  "Abia", "Adamawa", "Akwa Ibom", "Anambra", "Bauchi", "Bayelsa", "Benue", "Borno",
  "Cross River", "Delta", "Ebonyi", "Edo", "Ekiti", "Enugu", "FCT", "Gombe", "Imo",
  "Jigawa", "Kaduna", "Kano", "Katsina", "Kebbi", "Kogi", "Kwara", "Lagos", "Nasarawa",
  "Niger", "Ogun", "Ondo", "Osun", "Oyo", "Plateau", "Rivers", "Sokoto", "Taraba",
  "Yobe", "Zamfara",
];

const CSV_COLUMNS = [
  { key: "name", label: "Name" },
  { key: "address_line", label: "Address" },
  { key: "city", label: "City" },
  { key: "state", label: "State" },
  { key: "country", label: "Country" },
  { key: "postal_code", label: "Postal code" },
  { key: "capacity", label: "Capacity" },
  { key: "status", label: "Status" },
];

function csvEscape(value: unknown) {
  const str = value === null || value === undefined ? "" : String(value);
  return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
}

function toRows(locations: any[]) {
  return locations.map((l) => ({ ...l, status: l.is_active ? "active" : "inactive" }));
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

function buildPrintableTable(locations: any[], title: string) {
  const rows = toRows(locations);
  const head = CSV_COLUMNS.map((c) => `<th>${c.label}</th>`).join("");
  const body = rows
    .map(
      (r) =>
        `<tr>${CSV_COLUMNS.map((c) => `<td>${r[c.key] ?? "—"}</td>`).join("")}</tr>`
    )
    .join("");

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>${title}</title>
<style>
  body { font-family: -apple-system, Helvetica, Arial, sans-serif; color: #0A1F1C; padding: 24px; }
  h1 { font-size: 16px; margin-bottom: 4px; }
  p.meta { font-size: 11px; color: #666; margin-top: 0 0 16px; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; }
  th, td { text-align: left; padding: 6px 8px; border-bottom: 1px solid #ddd; }
  th { text-transform: uppercase; font-size: 10px; letter-spacing: 0.04em; color: #666; }
</style>
</head>
<body>
  <h1>${title}</h1>
  <p class="meta">Generated ${new Date().toLocaleString()} • ${rows.length} location${rows.length === 1 ? "" : "s"}</p>
  <table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>
</body>
</html>`;
}

export default function Index({ locations, filters }: { locations: any; filters: any }) {
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState(null);

  const createForm = useForm({
    name: "",
    address_line: "",
    city: "",
    state: "",
    country: "Nigeria",
    postal_code: "",
    capacity: "",
    is_active: true,
    notes: "",
  });

  const editForm = useForm({
    name: "",
    address_line: "",
    city: "",
    state: "",
    country: "",
    postal_code: "",
    capacity: "",
    is_active: true,
    notes: "",
  });

  function applyStateFilter(state: string) {
    router.get(route("admin.locations.index"), { ...filters, state }, { preserveState: true });
  }

  function applyActiveFilter(activeOnly: boolean) {
    router.get(
      route("admin.locations.index"),
      { ...filters, active_only: activeOnly ? "1" : undefined },
      { preserveState: true }
    );
  }

  function submitCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    createForm.post(route("admin.locations.store"), {
      onSuccess: () => {
        createForm.reset();
        setShowCreate(false);
      },
    });
  }

  function openEdit(location: any) {
    editForm.setData({
      name: location.name || "",
      address_line: location.address_line || "",
      city: location.city || "",
      state: location.state || "",
      country: location.country || "",
      postal_code: location.postal_code || "",
      capacity: location.capacity ?? "",
      is_active: !!location.is_active,
      notes: location.notes || "",
    });
    setEditing(location);
  }

  function submitEdit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editing) return; // Guard clause: if there is no active location being edited, do nothing
    editForm.patch(route("admin.locations.update", editing.id), {
      preserveScroll: true,
      onSuccess: () => setEditing(null),
    });
  }

  function destroyLocation(location: any) {
    if (!confirm(`Delete ${location.name}? This can't be undone.`)) return;
    router.delete(route("admin.locations.destroy", location.id), {
      preserveScroll: true,
      onError: (errors) => {
        alert(errors.message || "This location couldn't be deleted.");
      },
    });
  }

  function handleExportCSV() {
    const rows = toRows(locations.data);
    const lines = [
      CSV_COLUMNS.map((c) => c.label).join(","),
      ...rows.map((r) => CSV_COLUMNS.map((c) => csvEscape(r[c.key])).join(",")),
    ];
    downloadBlob(lines.join("\n"), `locations-${Date.now()}.csv`, "text/csv;charset=utf-8;");
  }

  function handlePrint() {
    window.print();
  }

  function handleExportPDF() {
    // No PDF library on the frontend — open a clean, print-only document in
    // a new tab and trigger the browser's print dialog, where "Save as PDF"
    // is a native destination. Distinct from the Print button, which prints
    // the admin page itself via the .print-area rules below.
    const html = buildPrintableTable(locations.data, "Locations");
    const win = window.open("", "_blank");
    if (!win) return;
    win.document.write(html);
    win.document.close();
    win.onload = () => win.print();
  }

  return (
    <>
      <Head title="Locations" />

      <style>{`
        @media print {
          .no-print { display: none !important; }
          .print-area { border: none !important; }
        }
      `}</style>

      <div className="mb-3 md:mb-5 no-print">
        <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">Locations</h1>
        <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
          Physical office and service locations across Nigeria.
        </p>
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex items-center gap-2">
          <select
            value={filters.state || ""}
            onChange={(e) => applyStateFilter(e.target.value)}
            className="input w-auto"
          >
            <option value="">All states</option>
            {NIGERIAN_STATES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <label className="flex items-center gap-2 text-[13px] text-[#0A1F1C]/70">
            <input
              type="checkbox"
              checked={!!filters.active_only}
              onChange={(e) => applyActiveFilter(e.target.checked)}
            />
            Active only
          </label>
        </div>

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
          <button onClick={() => setShowCreate(true)} className="rounded-xl bg-[#373461] px-3 py-1.5 text-[12.5px] font-semibold text-white md:px-4 md:py-2 md:text-[13.5px]">
            New location
          </button>
        </div>
      </div>

      <div className="print-area overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white">
        <ResponsiveTable>
          <thead className="border-b border-[#0A1F1C]/8 bg-[#0A1F1C]/[0.02] text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Address</th>
              <th className="px-4 py-3">City / State</th>
              <th className="px-4 py-3">Capacity</th>
              <th className="px-4 py-3">Orders</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 no-print"></th>
            </tr>
          </thead>
          <tbody>
            {locations.data.map((l) => (
              <tr key={l.id} className="border-b border-[#0A1F1C]/6 last:border-0">
                <td data-cell="title" className="px-4 py-3 font-medium">{l.name}</td>
                <td data-cell="meta" data-label="Address" className="px-4 py-3">{l.address_line}</td>
                <td data-cell="meta" data-label="City / State" className="px-4 py-3">{l.city}, {l.state}</td>
                <td data-cell="meta" data-label="Capacity" className="px-4 py-3">{l.capacity ?? "—"}</td>
                <td data-cell="meta" data-label="Orders" className="px-4 py-3">{l.virtual_address_orders_count ?? 0}</td>
                <td data-cell="status" className="px-4 py-3">
                  <StatusBadge
                    label={l.is_active ? "active" : "inactive"}
                    tone={STATUS_TONE[l.is_active ? "active" : "inactive"]}
                  />
                </td>
                <td data-cell="actions" className="px-4 py-3 text-right no-print">
                  <RowActions
                    label={`Actions for ${l.name}`}
                    actions={[
                      { label: "Edit", onClick: () => openEdit(l) },
                      { label: "Delete", tone: "danger", onClick: () => destroyLocation(l) },
                    ]}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </ResponsiveTable>
      </div>

      <div className="no-print">
        <Pagination paginator={locations} />
      </div>

      {showCreate && (
        <Modal title="New location" onClose={() => setShowCreate(false)}>
          <form onSubmit={submitCreate} className="space-y-3">
            <label className="block text-[13px]">
              <span className="mb-1 block font-medium text-[#0A1F1C]/70">Name</span>
              <input
                value={createForm.data.name}
                onChange={(e) => createForm.setData("name", e.target.value)}
                className="input"
                placeholder="e.g. Abuja Central Business Hub"
              />
              {createForm.errors.name && <p className="mt-1 text-[12px] text-[#B3261E]">{createForm.errors.name}</p>}
            </label>

            <label className="block text-[13px]">
              <span className="mb-1 block font-medium text-[#0A1F1C]/70">Address line</span>
              <input
                value={createForm.data.address_line}
                onChange={(e) => createForm.setData("address_line", e.target.value)}
                className="input"
              />
              {createForm.errors.address_line && <p className="mt-1 text-[12px] text-[#B3261E]">{createForm.errors.address_line}</p>}
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block text-[13px]">
                <span className="mb-1 block font-medium text-[#0A1F1C]/70">City</span>
                <input
                  value={createForm.data.city}
                  onChange={(e) => createForm.setData("city", e.target.value)}
                  className="input"
                />
                {createForm.errors.city && <p className="mt-1 text-[12px] text-[#B3261E]">{createForm.errors.city}</p>}
              </label>
              <label className="block text-[13px]">
                <span className="mb-1 block font-medium text-[#0A1F1C]/70">State</span>
                <select
                  value={createForm.data.state}
                  onChange={(e) => createForm.setData("state", e.target.value)}
                  className="input"
                >
                  <option value="">Select state…</option>
                  {NIGERIAN_STATES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                {createForm.errors.state && <p className="mt-1 text-[12px] text-[#B3261E]">{createForm.errors.state}</p>}
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block text-[13px]">
                <span className="mb-1 block font-medium text-[#0A1F1C]/70">Country</span>
                <input
                  value={createForm.data.country}
                  onChange={(e) => createForm.setData("country", e.target.value)}
                  className="input"
                />
              </label>
              <label className="block text-[13px]">
                <span className="mb-1 block font-medium text-[#0A1F1C]/70">Postal code</span>
                <input
                  value={createForm.data.postal_code}
                  onChange={(e) => createForm.setData("postal_code", e.target.value)}
                  className="input"
                />
              </label>
            </div>

            <label className="block text-[13px]">
              <span className="mb-1 block font-medium text-[#0A1F1C]/70">Capacity</span>
              <input
                type="number"
                min={0}
                value={createForm.data.capacity}
                onChange={(e) => createForm.setData("capacity", e.target.value)}
                className="input"
                placeholder="Concurrent orders this location can support"
              />
            </label>

            <label className="block text-[13px]">
              <span className="mb-1 block font-medium text-[#0A1F1C]/70">Notes</span>
              <textarea
                value={createForm.data.notes}
                onChange={(e) => createForm.setData("notes", e.target.value)}
                className="input"
                rows={2}
              />
            </label>

            <label className="flex items-center gap-2 text-[13px]">
              <input
                type="checkbox"
                checked={createForm.data.is_active}
                onChange={(e) => createForm.setData("is_active", e.target.checked)}
              />
              Active
            </label>

            <button disabled={createForm.processing} className="btn-primary">
              {createForm.processing ? "Creating…" : "Create location"}
            </button>
          </form>
        </Modal>
      )}

      {editing && (
        <Modal title={`Edit ${editing.name}`} onClose={() => setEditing(null)}>
          <form onSubmit={submitEdit} className="space-y-3">
            <label className="block text-[13px]">
              <span className="mb-1 block font-medium text-[#0A1F1C]/70">Name</span>
              <input
                value={editForm.data.name}
                onChange={(e) => editForm.setData("name", e.target.value)}
                className="input"
              />
              {editForm.errors.name && <p className="mt-1 text-[12px] text-[#B3261E]">{editForm.errors.name}</p>}
            </label>

            <label className="block text-[13px]">
              <span className="mb-1 block font-medium text-[#0A1F1C]/70">Address line</span>
              <input
                value={editForm.data.address_line}
                onChange={(e) => editForm.setData("address_line", e.target.value)}
                className="input"
              />
              {editForm.errors.address_line && <p className="mt-1 text-[12px] text-[#B3261E]">{editForm.errors.address_line}</p>}
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block text-[13px]">
                <span className="mb-1 block font-medium text-[#0A1F1C]/70">City</span>
                <input
                  value={editForm.data.city}
                  onChange={(e) => editForm.setData("city", e.target.value)}
                  className="input"
                />
                {editForm.errors.city && <p className="mt-1 text-[12px] text-[#B3261E]">{editForm.errors.city}</p>}
              </label>
              <label className="block text-[13px]">
                <span className="mb-1 block font-medium text-[#0A1F1C]/70">State</span>
                <select
                  value={editForm.data.state}
                  onChange={(e) => editForm.setData("state", e.target.value)}
                  className="input"
                >
                  <option value="">Select state…</option>
                  {NIGERIAN_STATES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                {editForm.errors.state && <p className="mt-1 text-[12px] text-[#B3261E]">{editForm.errors.state}</p>}
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block text-[13px]">
                <span className="mb-1 block font-medium text-[#0A1F1C]/70">Country</span>
                <input
                  value={editForm.data.country}
                  onChange={(e) => editForm.setData("country", e.target.value)}
                  className="input"
                />
              </label>
              <label className="block text-[13px]">
                <span className="mb-1 block font-medium text-[#0A1F1C]/70">Postal code</span>
                <input
                  value={editForm.data.postal_code}
                  onChange={(e) => editForm.setData("postal_code", e.target.value)}
                  className="input"
                />
              </label>
            </div>

            <label className="block text-[13px]">
              <span className="mb-1 block font-medium text-[#0A1F1C]/70">Capacity</span>
              <input
                type="number"
                min={0}
                value={editForm.data.capacity}
                onChange={(e) => editForm.setData("capacity", e.target.value)}
                className="input"
              />
            </label>

            <label className="block text-[13px]">
              <span className="mb-1 block font-medium text-[#0A1F1C]/70">Notes</span>
              <textarea
                value={editForm.data.notes}
                onChange={(e) => editForm.setData("notes", e.target.value)}
                className="input"
                rows={2}
              />
            </label>

            <label className="flex items-center gap-2 text-[13px]">
              <input
                type="checkbox"
                checked={editForm.data.is_active}
                onChange={(e) => editForm.setData("is_active", e.target.checked)}
              />
              Active
            </label>

            <button disabled={editForm.processing} className="btn-primary">
              {editForm.processing ? "Saving…" : "Save changes"}
            </button>
          </form>
        </Modal>
      )}
    </>
  );
}

Index.layout = {
  breadcrumbs: [
    { title: "Locations", href: "/admin/locations" },
  ],
};
