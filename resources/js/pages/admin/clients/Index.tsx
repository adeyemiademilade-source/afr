import { Head, Link, router, useForm } from "@inertiajs/react";
import { useMemo, useState } from "react";
import Modal from "@/components/admin/modal";
import Pagination from "@/components/admin/pagination";
import StatusBadge from "@/components/admin/status-badge";

import { route } from "ziggy-js";
import clients from "@/routes/admin/clients";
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
} from "lucide-react";

const KYC_TONE = { pending: "gray", submitted: "gold", verified: "green", rejected: "red" };

/** Small stat card used in the analytics row above the table. */
function AnalyticsCard({ icon, label, value, sub }: { icon: React.ReactNode; label: string; value: string | number; sub?: string }) {
  return (
    <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-4">
      <div className="flex items-center gap-2 text-[#0A1F1C]/40">
        {icon}
        <span className="text-[11px] font-medium uppercase tracking-wide">{label}</span>
      </div>
      <div className="mt-2 text-[20px] font-semibold text-[#0A1F1C]">{value}</div>
      {sub && <div className="mt-0.5 text-[11px] text-[#0A1F1C]/35">{sub}</div>}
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
        className="peer w-full rounded-lg border border-[#0A1F1C]/12 px-3 pb-1.5 pt-4 text-[13.5px] outline-none focus:border-[#0F3D2E]"
      />
      <label
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[13.5px] text-[#0A1F1C]/40 transition-all
          peer-focus:top-2.5 peer-focus:text-[10px] peer-focus:text-[#0F3D2E]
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
        className="w-full rounded-lg border border-[#0A1F1C]/12 px-3 pb-1.5 pt-4 text-[13.5px] outline-none focus:border-[#0F3D2E]"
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

export default function Index({ clients, filters }: { clients: any; filters: any }) {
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

    // Guard clause: If there is no active client being edited, do nothing
    if (!editing) return;

    // Capture the ID in a local variable so it remains stable
    const clientId = editing.id;

    form.patch(route("admin.clients.update", clientId), {
      preserveScroll: true,
      onSuccess: () => setEditing(null),
    });
  }

  // Analytics derived from the currently loaded page of clients.
  // If the backend later exposes aggregate totals (e.g. clients.stats), swap these
  // computed values out for the server-provided ones so the cards reflect the full dataset,
  // not just the rows on the current page.
  const stats = useMemo(() => {
    const data = clients.data ?? [];
    const verified = data.filter((c: any) => c.kyc_status === "verified").length;
    const pending = data.filter((c: any) => c.kyc_status === "pending").length;
    const totalLtv = data.reduce((sum: number, c: any) => sum + Number(c.lifetime_value || 0), 0);
    return { verified, pending, totalLtv };
  }, [clients.data]);

  function exportCsv() {
    const headers = ["Reference", "Name", "Email", "Phone", "Location", "KYC Status", "Engagements", "Lifetime Value"];
    const rows = clients.data.map((c: any) => [
      c.reference,
      c.name,
      c.email,
      c.phone || "",
      c.location || "",
      c.kyc_status,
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

  // Requires: npm install jspdf jspdf-autotable
  async function exportPdf() {
    const { default: jsPDF } = await import("jspdf");
    const autoTable = (await import("jspdf-autotable")).default;

    const doc = new jsPDF({ orientation: "landscape" });
    doc.setFontSize(14);
    doc.text("Clients", 14, 15);

    autoTable(doc, {
      startY: 20,
      head: [["Reference", "Name", "Email", "Location", "KYC", "Engagements", "LTV"]],
      body: clients.data.map((c: any) => [
        c.reference,
        c.name,
        c.email,
        c.location || "—",
        c.kyc_status,
        c.engagements_count,
        `NGN ${Number(c.lifetime_value).toLocaleString()}`,
      ]),
      styles: { fontSize: 9 },
      headStyles: { fillColor: [15, 61, 46] }, // #0F3D2E
    });

    doc.save(`clients-${new Date().toISOString().slice(0, 10)}.pdf`);
  }

  return (
    <>
      <Head title="Clients" />

      {/* Analytics */}
      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4 print:hidden">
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

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-3">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && applyFilters()}
            placeholder="Search name or email…"
            className="w-64 rounded-xl border border-[#0A1F1C]/12 bg-white px-3.5 py-2 text-[13.5px] outline-none focus:border-blue-500"
          />
          <select
            value={filters.kyc_status || ""}
            onChange={(e) => applyFilters({ kyc_status: e.target.value })}
            className="rounded-xl border border-[#0A1F1C]/12 bg-white px-3 py-2 text-[13.5px]"
          >
            <option value="">All KYC statuses</option>
            {Object.keys(KYC_TONE).map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={exportCsv}
            className="flex items-center gap-1.5 rounded-xl border border-[#0A1F1C]/12 bg-white px-3 py-2 text-[13px] font-semibold text-[#0A1F1C]/70 hover:bg-[#0A1F1C]/[0.03]"
          >
            <Download size={14} /> CSV
          </button>
          <button
            onClick={handlePrint}
            className="flex items-center gap-1.5 rounded-xl border border-[#0A1F1C]/12 bg-white px-3 py-2 text-[13px] font-semibold text-[#0A1F1C]/70 hover:bg-[#0A1F1C]/[0.03]"
          >
            <Printer size={14} /> Print
          </button>
          <button
            onClick={exportPdf}
            className="flex items-center gap-1.5 rounded-xl bg-[#0F3D2E] px-3 py-2 text-[13px] font-semibold text-white hover:bg-[#0F3D2E]/90"
          >
            <FileText size={14} /> PDF
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white print:rounded-none print:border-0">
        <table className="w-full text-left text-[13.5px]">
          <thead className="border-b border-[#0A1F1C]/8 bg-[#0A1F1C]/[0.02] text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">
            <tr>
              <th className="px-4 py-3">Reference</th>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Location</th>
              <th className="px-4 py-3">KYC</th>
              <th className="px-4 py-3">Engagements</th>
              <th className="px-4 py-3">LTV</th>
              <th className="px-4 py-3 print:hidden"></th>
            </tr>
          </thead>
          <tbody>
            {clients.data.map((c) => (
              <tr key={c.id} className="border-b border-[#0A1F1C]/6 last:border-0">
                <td className="px-4 py-3 font-medium">{c.reference}</td>
                <td className="px-4 py-3">
                  <Link
                    href={route("admin.clients.show", c.id)}
                    className="font-medium text-[#0A1F1C] hover:text-[#0F3D2E] hover:underline"
                    title={`View ${c.name}`}
                  >
                    {c.name}
                  </Link>
                  <div className="text-[12px] text-[#0A1F1C]/40">{c.email}</div>
                </td>
                <td className="px-4 py-3">{c.location || "—"}</td>
                <td className="px-4 py-3">
                  <StatusBadge label={c.kyc_status} tone={KYC_TONE[c.kyc_status]} />
                </td>
                <td className="px-4 py-3">{c.engagements_count}</td>
                <td className="px-4 py-3">₦{Number(c.lifetime_value).toLocaleString()}</td>
                <td className="px-4 py-3 text-right print:hidden">
                  <div className="flex justify-end gap-3">
                    <button
                      onClick={() => openEdit(c)}
                      className="font-semibold text-[#0A1F1C]/60"
                      title={`Edit ${c.name}`}
                    >
                      <Edit size={16} />
                    </button>
                    <Link
                      href={route("admin.clients.show", c.id)}
                      className="font-semibold text-[#0F3D2E]"
                      title={`View ${c.name}`}
                    >
                      <Eye size={16} />
                    </Link>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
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
            <button disabled={form.processing} className="w-full rounded-lg bg-[#0F3D2E] py-2 text-[13.5px] font-semibold text-white disabled:opacity-50">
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
