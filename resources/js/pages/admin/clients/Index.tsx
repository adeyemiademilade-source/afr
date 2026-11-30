import { Head, Link, router, useForm } from "@inertiajs/react";
import { attentionRow, attentionTitle } from "@/components/attention";
import ResponsiveTable, { RowActions } from "@/components/responsive-table";
import { useMemo, useState } from "react";
import Modal from "@/components/admin/modal";
import Pagination from "@/components/admin/pagination";
import StatusBadge from "@/components/admin/status-badge";

import { route } from "ziggy-js";
import {
  Edit,
  Eye,
  Download,
  Printer,
  FileText,
  Users,
  ShieldCheck,
  Clock,
  TrendingUp,
  UserPlus,
} from "lucide-react";

const KYC_TONE = { pending: "gray", submitted: "gold", verified: "green", rejected: "red" };

/** Small stat card used in the analytics row above the table. */
function AnalyticsCard({ icon, label, value, sub }: { icon: React.ReactNode; label: string; value: string | number; sub?: string }) {
  return (
    <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white px-3 py-2.5 md:p-4">
      <div className="flex items-center gap-2 text-[#0A1F1C]/40">
        {icon}
        <span className="text-[10px] font-medium uppercase tracking-wide md:text-[11px]">{label}</span>
      </div>
      <div className="mt-1 truncate text-lg font-semibold text-[#0A1F1C] md:mt-2 md:text-[20px]">{value}</div>
      {sub && <div className="mt-0.5 text-[10px] text-[#0A1F1C]/35 md:text-[11px]">{sub}</div>}
    </div>
  );
}

/** Floating-label text input — label sits inline, then "pulls up" once the field has focus or content. */
function FloatingInput({
  label,
  value,
  onChange,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  type?: string;
}) {
  return (
    <div className="relative">
      <input
        value={value}
        onChange={onChange}
        type={type}
        placeholder=" "
        className="peer w-full rounded-lg border border-[#0A1F1C]/12 px-3 pb-1.5 pt-4 text-[13.5px] outline-none focus:border-[#373461]"
      />
      <label
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[13.5px] text-[#0A1F1C]/40 transition-all
          peer-focus:top-2.5 peer-focus:text-[10px] peer-focus:text-[#373461]
          peer-[:not(:placeholder-shown)]:top-2.5 peer-[:not(:placeholder-shown)]:text-[10px]"
      >
        {label}
      </label>
    </div>
  );
}

/** Floating-label select — label is always pulled up since a select always carries a value. */
function FloatingSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLSelectElement>) => void;
  options: string[];
}) {
  return (
    <div className="relative">
      <select
        value={value}
        onChange={onChange}
        className="w-full rounded-lg border border-[#0A1F1C]/12 px-3 pb-1.5 pt-4 text-[13.5px] outline-none focus:border-[#373461]"
      >
        {options.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>
      <label className="pointer-events-none absolute left-3 top-2.5 text-[10px] text-[#0A1F1C]/40">{label}</label>
    </div>
  );
}

export default function Index({ clients, filters, advisors }: { clients: any; filters: any; advisors: any[] }) {
  const [search, setSearch] = useState(filters.search || "");
  const [editing, setEditing] = useState(null);
  const form = useForm({ name: "", phone: "", location: "", kyc_status: "pending" });

  function applyFilters(next = {}) {
    router.get(route("admin.clients.index"), { search, kyc_status: filters.kyc_status, ...next }, { preserveState: true });
  }

  function openEdit(client: any) {
    setEditing(client);
    form.setData({
      name: client.name,
      phone: client.phone || "",
      location: client.location || "",
      kyc_status: client.kyc_status,
    });
  }

  function submitEdit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editing) return;
    const clientId = editing.id;
    form.patch(route("admin.clients.update", clientId), {
      preserveScroll: true,
      onSuccess: () => setEditing(null),
    });
  }

  function assignAdvisor(client: any, advisorId: string) {
    router.patch(
      route("admin.clients.assign-advisor", client.id),
      { advisor_id: advisorId || null },
      { preserveScroll: true }
    );
  }

  const stats = useMemo(() => {
    const data = clients.data ?? [];
    const verified = data.filter((c: any) => c.kyc_status === "verified").length;
    const pending = data.filter((c: any) => c.kyc_status === "pending").length;
    const totalLtv = data.reduce((sum: number, c: any) => sum + Number(c.lifetime_value || 0), 0);
    return { verified, pending, totalLtv };
  }, [clients.data]);

  function exportCsv() {
    const headers = ["Reference", "Name", "Email", "Phone", "Location", "KYC Status", "Advisor", "Engagements", "Lifetime Value"];
    const rows = clients.data.map((c: any) => [
      c.reference,
      c.name,
      c.email,
      c.phone || "",
      c.location || "",
      c.kyc_status,
      c.advisor?.user?.name || "",
      c.engagements_count,
      c.lifetime_value,
    ]);
    const csvContent = [headers, ...rows]
      .map((row) => row.map((cell: any) => `"${String(cell ?? "").replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `clients-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  function handlePrint() {
    window.print();
  }

  async function exportPdf() {
    const { default: jsPDF } = await import("jspdf");
    const autoTable = (await import("jspdf-autotable")).default;

    const doc = new jsPDF({ orientation: "landscape" });
    doc.setFontSize(14);
    doc.text("Clients", 14, 15);

    autoTable(doc, {
      startY: 20,
      head: [["Reference", "Name", "Email", "Location", "KYC", "Advisor", "Engagements", "LTV"]],
      body: clients.data.map((c: any) => [
        c.reference,
        c.name,
        c.email,
        c.location || "—",
        c.kyc_status,
        c.advisor?.user?.name || "Unassigned",
        c.engagements_count,
        `NGN ${Number(c.lifetime_value).toLocaleString()}`,
      ]),
      styles: { fontSize: 9 },
      headStyles: { fillColor: [15, 61, 46] },
    });

    doc.save(`clients-${new Date().toISOString().slice(0, 10)}.pdf`);
  }

  return (
    <>
      <Head title="Clients" />

      <div className="mb-3 md:mb-5 print:hidden">
        <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">Clients</h1>
        <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
          Every client account, their verification status, and lifetime value.
        </p>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-2 md:mb-5 md:gap-3 md:grid-cols-4 print:hidden">
        <AnalyticsCard icon={<Users size={16} />} label="Total clients" value={clients.total ?? clients.data.length} />
        <AnalyticsCard icon={<ShieldCheck size={16} />} label="Verified" value={stats.verified} sub="this page" />
        <AnalyticsCard icon={<Clock size={16} />} label="Pending KYC" value={stats.pending} sub="this page" />
        <AnalyticsCard
          icon={<TrendingUp size={16} />}
          label="Total LTV"
          value={`₦${stats.totalLtv.toLocaleString()}`}
          sub="this page"
        />
      </div>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 md:mb-4 md:gap-3 print:hidden">
        <div className="flex items-center gap-3">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && applyFilters()}
            placeholder="Search name or email…"
            className="w-full rounded-xl border border-[#0A1F1C]/12 bg-white px-3 py-1.5 md:max-w-xs text-[12.5px] md:px-3.5 md:py-2 md:text-[13.5px] text-[#0A1F1C] focus:border-[#373461] focus:outline-none focus:ring-1 focus:ring-[#373461]/20"
          />
          <select
            value={filters.kyc_status || ""}
            onChange={(e) => applyFilters({ kyc_status: e.target.value })}
            className="min-w-[8.5rem] flex-1 rounded-xl border border-[#0A1F1C]/12 bg-white px-2.5 py-1.5 text-[12.5px] text-[#0A1F1C] md:min-w-0 md:flex-none md:px-3.5 md:py-2 md:text-[13.5px] focus:border-[#373461] focus:outline-none focus:ring-1 focus:ring-[#373461]/20"
          >
            <option value="">All KYC statuses</option>
            {Object.keys(KYC_TONE).map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="order-first ml-auto flex items-center gap-2 md:order-none md:ml-0 md:gap-3">
          <Link
            href={route("admin.clients.create")}
            className="flex items-center gap-1.5 rounded-xl bg-[#0B6E4F] px-2.5 py-1.5 text-[12px] font-semibold text-white hover:bg-[#0B6E4F]/90 md:px-3 md:py-2 md:text-[13px]"
          >
            <UserPlus size={14} /> Add new client
          </Link>
          <button
            onClick={exportCsv}
            className="flex items-center gap-1.5 rounded-xl border border-[#0A1F1C]/12 bg-white px-2.5 py-1.5 text-[12px] font-semibold md:px-3 md:py-2 md:text-[13px] text-[#0A1F1C]/70 hover:bg-[#0A1F1C]/[0.03]"
          >
            <Download size={14} /> CSV
          </button>
          <button
            onClick={handlePrint}
            className="flex items-center gap-1.5 rounded-xl border border-[#0A1F1C]/12 bg-white px-2.5 py-1.5 text-[12px] font-semibold md:px-3 md:py-2 md:text-[13px] text-[#0A1F1C]/70 hover:bg-[#0A1F1C]/[0.03]"
          >
            <Printer size={14} /> Print
          </button>
          <button
            onClick={exportPdf}
            className="flex items-center gap-1.5 rounded-xl bg-[#373461] px-2.5 py-1.5 text-[12px] font-semibold md:px-3 md:py-2 md:text-[13px] text-white hover:bg-[#373461]/90"
          >
            <FileText size={14} /> PDF
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white print:rounded-none print:border-0">
        <ResponsiveTable>
          <thead className="border-b border-[#0A1F1C]/8 bg-[#0A1F1C]/[0.02] text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">
            <tr>
              <th className="px-4 py-3">Client</th>
              <th className="px-4 py-3">KYC</th>
              <th className="px-4 py-3">Advisor</th>
              <th className="px-4 py-3">Engagements</th>
              <th className="px-4 py-3">LTV</th>
              <th className="px-4 py-3 print:hidden"></th>
            </tr>
          </thead>
          <tbody>
            {clients.data.map((c) => (
              <tr key={c.id} title={attentionTitle(c)} className={`border-b border-[#0A1F1C]/6 last:border-0 ${attentionRow(c)}`}>
                <td data-cell="title" className="px-4 py-3">
                  <div className="text-[11px] font-medium text-[#0A1F1C]/40">{c.reference}</div>
                  <Link
                    href={route("admin.clients.show", c.id)}
                    className="font-medium text-[#0A1F1C] hover:text-[#373461] hover:underline"
                    title={`View ${c.name}`}
                  >
                    {c.name}
                  </Link>
                  <div data-rt-sub className="text-[12px] text-[#0A1F1C]/40">{c.email}</div>
                  <div data-rt-sub className="text-[12px] text-[#0A1F1C]/40">{c.location || "—"}</div>
                </td>
                <td data-cell="status" className="px-4 py-3">
                  <StatusBadge label={c.kyc_status} tone={KYC_TONE[c.kyc_status]} />
                </td>
                <td data-cell="meta" data-label="Advisor" className="px-4 py-3 print:hidden">
                  <select
                    value={c.advisor_id ?? ""}
                    onChange={(e) => assignAdvisor(c, e.target.value)}
                    className="rounded-lg max-w-22 border-0 px-2 py-1 text-[12.5px]"
                  >
                    <option value="">Unassigned</option>
                    {advisors.map((a: any) => (
                      <option key={a.id} value={a.id}>{a.user?.name} — {a.title}</option>
                    ))}
                  </select>
                </td>
                <td data-cell="hidden" className="px-4 py-3 hidden print:table-cell">{c.advisor?.user?.name || "Unassigned"}</td>
                <td data-cell="meta" data-label="Engagements" className="px-4 py-3">{c.engagements_count}</td>
                <td data-cell="meta" data-label="LTV" className="px-4 py-3">₦{Number(c.lifetime_value).toLocaleString()}</td>
                <td data-cell="actions" className="px-4 py-3 text-right print:hidden">
                  <RowActions
                    label={`Actions for ${c.name}`}
                    actions={[
                      { label: "Edit", icon: <Edit size={16} />, onClick: () => openEdit(c) },
                      { label: "View", icon: <Eye size={16} />, tone: "accent", href: route("admin.clients.show", c.id) },
                    ]}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </ResponsiveTable>
      </div>

      <div className="print:hidden">
        <Pagination paginator={clients} />
      </div>

      {editing && (
        <Modal title={`Edit ${editing.name}`} onClose={() => setEditing(null)}>
          <form onSubmit={submitEdit} className="space-y-3">
            <FloatingInput label="Name" value={form.data.name} onChange={(e) => form.setData("name", e.target.value)} />
            <FloatingInput label="Phone" value={form.data.phone} onChange={(e) => form.setData("phone", e.target.value)} />
            <FloatingInput label="Location" value={form.data.location} onChange={(e) => form.setData("location", e.target.value)} />
            <FloatingSelect
              label="KYC status"
              value={form.data.kyc_status}
              onChange={(e) => form.setData("kyc_status", e.target.value)}
              options={Object.keys(KYC_TONE)}
            />
            <button disabled={form.processing} className="w-full rounded-lg bg-[#373461] py-1.5 text-[12.5px] font-semibold md:py-2 md:text-[13.5px] text-white disabled:opacity-50">
              {form.processing ? "Saving…" : "Save changes"}
            </button>
          </form>
        </Modal>
      )}
    </>
  );
}

Index.layout = {
  breadcrumbs: [
    {
      title: "Clients",
      href: "#",
    },
  ],
};