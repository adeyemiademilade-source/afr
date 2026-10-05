import { Head, Link, router, useForm } from "@inertiajs/react";
import ResponsiveTable, { RowActions } from "@/components/responsive-table";
import { useState } from "react";
import Modal from "@/components/admin/modal";
import Pagination from "@/components/admin/pagination";
import { FloatingInput, FloatingSelect } from "@/components/admin/floating-field";
import { route } from "ziggy-js";

const STATUS_OPTIONS = ["pending_payment", "active", "suspended", "expired", "cancelled"];

const STATUS_LABEL: Record<string, string> = {
  pending_payment: "Pending payment",
  active: "Active",
  suspended: "Suspended",
  expired: "Expired",
  cancelled: "Cancelled",
};

// Same idea as users/Index.tsx's roleColor() — one color per state,
// reused for both the table's status text and the edit modal's helper
// text, so a glance at the table tells you what's healthy vs. what
// needs attention without reading the word itself.
const STATUS_COLOR: Record<string, string> = {
  pending_payment: "#8A6D1D",
  active: "#373461",
  suspended: "#B3401F",
  expired: "rgba(10,31,28,0.45)",
  cancelled: "#B3401F",
};

function statusColor(status: string) {
  return STATUS_COLOR[status] ?? "rgba(10,31,28,0.45)";
}

// Same 16px inline-SVG icon approach as users/Index.tsx — no icon
// library dependency, all currentColor so they inherit the button color.
function IconPencil() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  );
}

function IconRefresh() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12a9 9 0 1 1-2.64-6.36" />
      <path d="M21 3v6h-6" />
    </svg>
  );
}

function IconTrash() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 6h18" />
      <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      <path d="M10 11v6" />
      <path d="M14 11v6" />
    </svg>
  );
}

function statCard(label: string, value: string | number, accent?: string) {
  return (
    <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white px-3 py-2.5 md:px-4 md:py-3.5">
      <div className="text-[10px] uppercase tracking-wide text-[#0A1F1C]/40 md:text-[11px]">{label}</div>
      <div className="mt-0.5 text-lg font-semibold md:mt-1 md:text-[22px]" style={accent ? { color: accent } : undefined}>
        {value}
      </div>
    </div>
  );
}

interface Advisor {
  id: number;
  user: { name: string };
}

export default function Index({
  orders,
  filters,
  clients,
  advisors,
  engagements,
  services,
  stats,
}: {
  orders: any;
  filters: { search?: string; status?: string };
  clients: { id: number; name: string }[];
  advisors: Advisor[];
  engagements: { id: number; reference: string; client_id: number }[];
  services: { id: number; name: string; price: number }[];
  stats: { active: number; pending: number; renewing_soon: number };
}) {
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [search, setSearch] = useState(filters.search ?? "");
  const [status, setStatus] = useState(filters.status ?? "");

  const createForm = useForm({
    client_id: "",
    engagement_id: "",
    service_id: "",
    domain: "",
    server: "",
    renews_at: "",
  });

  const editForm = useForm({
    status: "pending_payment",
    advisor_id: "",
    domain: "",
    server: "",
    renews_at: "",
    auto_renew: true as boolean,
    notes: "",
  });

  function applyFilters(e?: React.FormEvent) {
    e?.preventDefault();
    router.get(
      route("admin.hosting-services.index"),
      { search: search || undefined, status: status || undefined },
      { preserveState: true, replace: true }
    );
  }

  function clearFilters() {
    setSearch("");
    setStatus("");
    router.get(route("admin.hosting-services.index"), {}, { preserveState: true, replace: true });
  }

  function submitCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!createForm.data.client_id || !createForm.data.service_id) return;
    createForm.post(route("admin.hosting-services.store"), {
      onSuccess: () => {
        createForm.reset();
        setShowCreate(false);
      },
    });
  }

  function openEdit(order: any) {
    editForm.setData({
      status: order.details?.sub_status ?? order.status,
      advisor_id: order.advisor_id ?? "",
      domain: order.details?.domain ?? "",
      server: order.details?.server ?? "",
      renews_at: order.details?.renews_at ?? "",
      auto_renew: order.details?.auto_renew ?? true,
      notes: order.notes ?? "",
    });
    setEditing(order);
  }

  function submitEdit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editing) return;
    editForm.patch(route("admin.hosting-services.update", editing.id), {
      preserveScroll: true,
      onSuccess: () => setEditing(null),
    });
  }

  function renew(order: any) {
    if (!confirm(`Renew ${order.reference} for another 12 months?`)) return;
    router.patch(route("admin.hosting-services.renew", order.id), {}, { preserveScroll: true });
  }

  function destroy(order: any) {
    if (!confirm(`Remove ${order.reference}? This can't be undone.`)) return;
    router.delete(route("admin.hosting-services.destroy", order.id), { preserveScroll: true });
  }

  const relevantEngagements = engagements.filter((e) => !createForm.data.client_id || String(e.client_id) === String(createForm.data.client_id));

  return (
    <>
      <Head title="Hosting Services" />

      <div className="mb-3 md:mb-5">
        <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">Hosting Services</h1>
        <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
          Domain and hosting subscriptions purchased by clients, with renewal status.
        </p>
      </div>

      <div className="mb-4 grid grid-cols-3 gap-2 md:mb-5 md:gap-3">
        {statCard("Active", stats.active, STATUS_COLOR.active)}
        {statCard("Pending payment", stats.pending, STATUS_COLOR.pending_payment)}
        {statCard("Renewing within 7 days", stats.renewing_soon, STATUS_COLOR.suspended)}
      </div>

      <form onSubmit={applyFilters} className="mb-3 flex flex-wrap items-center justify-between gap-2 md:mb-4 md:gap-3">
        <div className="flex w-full flex-wrap items-center gap-2 md:w-auto md:flex-1">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search reference, domain, or client…"
            className="w-full rounded-xl border border-[#0A1F1C]/12 bg-white px-3 py-1.5 md:max-w-xs text-[12.5px] md:px-3.5 md:py-2 md:text-[13.5px] text-[#0A1F1C] focus:border-[#373461] focus:outline-none focus:ring-1 focus:ring-[#373461]/20"
          />
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="min-w-[8.5rem] flex-1 rounded-xl border border-[#0A1F1C]/12 bg-white px-2.5 py-1.5 text-[12.5px] text-[#0A1F1C] md:min-w-0 md:flex-none md:px-3.5 md:py-2 md:text-[13.5px] focus:border-[#373461] focus:outline-none focus:ring-1 focus:ring-[#373461]/20"
          >
            <option value="">All statuses</option>
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </select>
          <button type="submit" className="rounded-xl bg-[#0A1F1C]/[0.06] px-3.5 py-2 text-[13px] font-semibold text-[#0A1F1C]/70">
            Apply
          </button>
          {(search || status) && (
            <button type="button" onClick={clearFilters} className="text-[13px] font-semibold text-[#0A1F1C]/40">
              Clear filters
            </button>
          )}
        </div>

        <button type="button" onClick={() => setShowCreate(true)} className="rounded-xl bg-[#373461] px-3 py-1.5 text-[12.5px] font-semibold text-white md:px-4 md:py-2 md:text-[13.5px]">
          New hosting order
        </button>
      </form>

      <div className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white">
        <ResponsiveTable>
          <thead className="border-b border-[#0A1F1C]/8 bg-[#0A1F1C]/[0.02] text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">
            <tr>
              <th className="px-4 py-3">Client</th>
              <th className="px-4 py-3">Plan</th>
              <th className="px-4 py-3">Server</th>
              <th className="px-4 py-3">Renews</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {orders.data.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-[#0A1F1C]/40">
                  No hosting orders match these filters.
                </td>
              </tr>
            )}
            {orders.data.map((o: any) => (
              <tr key={o.id} className="border-b border-[#0A1F1C]/6 last:border-0">
                {/* Client + reference collapsed into one cell — same
                    stacked pattern as users/Index.tsx's name+email. */}
                <td data-cell="title" className="px-4 py-3">
                  <div className="font-medium text-[#0A1F1C]">{o.client?.name}</div>
                  <div data-rt-sub className="text-[12.5px] text-[#0A1F1C]/50">{o.reference}</div>
                </td>
                {/* Plan + domain collapsed the same way. */}
                <td data-cell="meta" data-label="Plan" className="px-4 py-3">
                  <div className="font-medium text-[#0A1F1C]">{o.service?.name}</div>
                  <div className="text-[12.5px] text-[#0A1F1C]/50">{o.details?.domain ?? "No domain on file"}</div>
                </td>
                <td data-cell="meta" data-label="Server" className="px-4 py-3 text-[#0A1F1C]/60">{o.details?.server ?? "—"}</td>
                <td data-cell="meta" data-label="Renews" className="px-4 py-3 text-[#0A1F1C]/60">{o.details?.renews_at ?? "—"}</td>
                <td data-cell="status" className="px-4 py-3">
                  <span className="text-[13px] font-semibold" style={{ color: statusColor(o.details?.sub_status ?? o.status) }}>
                    {STATUS_LABEL[o.details?.sub_status ?? o.status] ?? o.status}
                  </span>
                </td>
                <td data-cell="actions" className="px-4 py-3 text-right">
                  <RowActions
                    label={`Actions for ${o.reference}`}
                    actions={[
                      { label: "Edit", icon: <IconPencil />, onClick: () => openEdit(o) },
                      { label: "Renew (+12 months)", icon: <IconRefresh />, tone: "accent", onClick: () => renew(o) },
                      { label: "Delete", icon: <IconTrash />, tone: "danger", onClick: () => destroy(o) },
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
        <Modal title="New hosting order" onClose={() => setShowCreate(false)}>
          <form onSubmit={submitCreate} className="space-y-3">
            <FloatingSelect
              id="create-client"
              label="Client"
              value={createForm.data.client_id}
              onChange={(e) => createForm.setData("client_id", e.target.value)}
            >
              <option value="">Select client…</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </FloatingSelect>
            <FloatingSelect
              id="create-engagement"
              label="Engagement (optional)"
              value={createForm.data.engagement_id}
              onChange={(e) => createForm.setData("engagement_id", e.target.value)}
            >
              <option value="">No engagement (standalone)</option>
              {relevantEngagements.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.reference}
                </option>
              ))}
            </FloatingSelect>
            <FloatingSelect
              id="create-service"
              label="Hosting plan"
              value={createForm.data.service_id}
              onChange={(e) => createForm.setData("service_id", e.target.value)}
            >
              <option value="">Select plan…</option>
              {services.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} — ₦{Number(s.price).toLocaleString()}
                </option>
              ))}
            </FloatingSelect>
            <FloatingInput
              id="create-domain"
              label="Domain"
              value={createForm.data.domain}
              onChange={(e) => createForm.setData("domain", e.target.value)}
            />
            <FloatingInput
              id="create-server"
              label="Server"
              value={createForm.data.server}
              onChange={(e) => createForm.setData("server", e.target.value)}
            />
            <FloatingInput
              id="create-renews-at"
              label="Renews on"
              type="date"
              value={createForm.data.renews_at}
              onChange={(e) => createForm.setData("renews_at", e.target.value)}
            />
            <button disabled={createForm.processing} className="w-full rounded-lg bg-[#373461] py-1.5 text-[12.5px] font-semibold md:py-2 md:text-[13.5px] text-white disabled:opacity-50">
              {createForm.processing ? "Creating…" : "Create order"}
            </button>
          </form>
        </Modal>
      )}

      {editing && (
        <Modal title={`Edit ${editing.reference}`} onClose={() => setEditing(null)}>
          <form onSubmit={submitEdit} className="space-y-3">
            <FloatingSelect
              id="edit-status"
              label="Status"
              value={editForm.data.status}
              onChange={(e) => editForm.setData("status", e.target.value)}
            >
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABEL[s]}
                </option>
              ))}
            </FloatingSelect>
            <FloatingSelect
              id="edit-advisor"
              label="Advisor"
              value={editForm.data.advisor_id}
              onChange={(e) => editForm.setData("advisor_id", e.target.value)}
            >
              <option value="">Unassigned</option>
              {advisors.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.user.name}
                </option>
              ))}
            </FloatingSelect>
            <FloatingInput
              id="edit-domain"
              label="Domain"
              value={editForm.data.domain}
              onChange={(e) => editForm.setData("domain", e.target.value)}
            />
            <FloatingInput
              id="edit-server"
              label="Server"
              value={editForm.data.server}
              onChange={(e) => editForm.setData("server", e.target.value)}
            />
            <FloatingInput
              id="edit-renews-at"
              label="Renews on"
              type="date"
              value={editForm.data.renews_at}
              onChange={(e) => editForm.setData("renews_at", e.target.value)}
            />
            <label className="flex items-center gap-2 text-[13px] text-[#0A1F1C]/70">
              <input
                type="checkbox"
                checked={editForm.data.auto_renew}
                onChange={(e) => editForm.setData("auto_renew", e.target.checked)}
                className="h-4 w-4"
              />
              Auto-renew
            </label>
            <textarea
              placeholder="Notes"
              value={editForm.data.notes}
              onChange={(e) => editForm.setData("notes", e.target.value)}
              rows={2}
              className="w-full rounded-lg border border-[#0A1F1C]/12 bg-white px-3 py-2 text-[13.5px] text-[#0A1F1C] focus:border-[#373461] focus:outline-none focus:ring-1 focus:ring-[#373461]/20"
            />
            <button disabled={editForm.processing} className="w-full rounded-lg bg-[#373461] py-1.5 text-[12.5px] font-semibold md:py-2 md:text-[13.5px] text-white disabled:opacity-50">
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
    { title: "Hosting services", href: "/admin/hosting-services" },
  ],
};
