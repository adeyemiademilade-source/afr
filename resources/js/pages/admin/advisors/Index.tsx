import { Head, Link, router, useForm } from "@inertiajs/react";
import ResponsiveTable, { RowActions } from "@/components/responsive-table";
import { useEffect, useMemo, useRef, useState } from "react";
import Modal from "@/components/admin/modal";
import Pagination from "@/components/admin/pagination";
import StatusBadge from "@/components/admin/status-badge";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

import { route } from "ziggy-js";

const STATUS_OPTIONS = ["active", "inactive", "suspended"];
const STATUS_COLOR = { active: "#373461", inactive: "rgba(10,31,28,0.5)", suspended: "#B3401F" };

type VerificationStatus = "pending" | "verified" | "rejected";

// Onboarding review status — mirrors the vendor onboarding workflow
// (admin/vendors/Index.tsx): an invited advisor completes their own
// profile at /admin/my-advisor-profile, and admin verifies/rejects it
// here before they're treated as fully onboarded.
const VERIFICATION_LABEL: Record<VerificationStatus, string> = {
  pending: "Pending review",
  verified: "Verified",
  rejected: "Changes requested",
};

const VERIFICATION_COLOR: Record<VerificationStatus, string> = {
  pending: "bg-[#C9A227]/10 text-[#8a6d16]",
  verified: "bg-[#373461]/10 text-[#373461]",
  rejected: "bg-[#B3401F]/10 text-[#B3401F]",
};

// Floating label field — shared across the create/edit forms so every input
// gets the same "pull up" label behaviour (label sits inside the field until
// focused or filled, then floats above it).
function FloatingField({
  id,
  label,
  type = "text",
  value,
  onChange,
  className = "",
  required = false,
}: {
  id: string;
  label: string;
  type?: string;
  value: any;
  onChange: (value: string) => void;
  className?: string;
  required?: boolean;
}) {
  return (
    <div className={`relative ${className}`}>
      <input
        id={id}
        type={type}
        placeholder=" "
        required={required}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="peer w-full rounded-lg border border-[#0A1F1C]/12 bg-white px-3 pb-2 pt-5 text-[13.5px] text-[#0A1F1C] placeholder-transparent focus:border-[#373461] focus:outline-none focus:ring-1 focus:ring-[#373461]/20"
      />
      <label
        htmlFor={id}
        className="pointer-events-none absolute left-3 top-2 text-[11px] font-medium text-[#0A1F1C]/40 transition-all duration-150 peer-placeholder-shown:top-1/2 peer-placeholder-shown:-translate-y-1/2 peer-placeholder-shown:text-[13.5px] peer-placeholder-shown:text-[#0A1F1C]/35 peer-focus:top-2 peer-focus:translate-y-0 peer-focus:text-[11px] peer-focus:text-[#373461]"
      >
        {label}
      </label>
    </div>
  );
}

function FloatingSelect({
  id,
  label,
  value,
  onChange,
  options,
  className = "",
  placeholder,
  required = false,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: string[];
  className?: string;
  placeholder?: string;
  required?: boolean;
}) {
  return (
    <div className={`relative ${className}`}>
      <select
        id={id}
        value={value}
        required={required}
        onChange={(e) => onChange(e.target.value)}
        className="peer w-full rounded-lg border border-[#0A1F1C]/12 bg-white px-3 pb-2 pt-5 text-[13.5px] text-[#0A1F1C] focus:border-[#373461] focus:outline-none focus:ring-1 focus:ring-[#373461]/20"
      >
        {placeholder && (
          <option value="" disabled>
            {placeholder}
          </option>
        )}
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
      <label
        htmlFor={id}
        className="pointer-events-none absolute left-3 top-2 text-[11px] font-medium text-[#373461]/70"
      >
        {label}
      </label>
    </div>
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

function ExportMenu({ onCsv, onPdf }: { onCsv: () => void; onPdf: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1.5 rounded-xl border border-[#0A1F1C]/12 bg-white px-4 py-2 text-[13.5px] font-semibold text-[#0A1F1C]/70"
      >
        Export
        <svg width="10" height="6" viewBox="0 0 10 6" fill="none" className={`transition-transform ${open ? "rotate-180" : ""}`}>
          <path d="M1 1L5 5L9 1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && (
        <div className="absolute right-0 z-10 mt-2 w-40 overflow-hidden rounded-xl border border-[#0A1F1C]/8 bg-white shadow-lg">
          <button
            onClick={() => { onCsv(); setOpen(false); }}
            className="block w-full px-4 py-2.5 text-left text-[13.5px] font-medium text-[#0A1F1C]/70 hover:bg-[#0A1F1C]/[0.04]"
          >
            Export as CSV
          </button>
          <button
            onClick={() => { onPdf(); setOpen(false); }}
            className="block w-full px-4 py-2.5 text-left text-[13.5px] font-medium text-[#0A1F1C]/70 hover:bg-[#0A1F1C]/[0.04]"
          >
            Export as PDF
          </button>
        </div>
      )}
    </div>
  );
}

function exportAdvisorsCsv(advisors: any[]) {
  const headers = ["Reference", "Name", "Title", "Department", "Location", "Status", "Active Cases", "Max Cases"];

  const escapeCsv = (val: unknown) => {
    const str = String(val ?? "");
    return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };

  const rows = advisors.map((a) => [
    a.reference,
    a.user?.name || "",
    a.title,
    a.department || "",
    a.location || "",
    a.status,
    a.active_engagements_count,
    a.max_cases,
  ]);

  const csv = [headers, ...rows].map((row) => row.map(escapeCsv).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const stamp = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `advisors-${stamp}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function exportAdvisorsPdf(advisors: any[], analytics: { total: number; active: number; inactive: number; suspended: number; activeCases: number; capacity: number; utilization: number }) {
  const headers = ["Reference", "Name", "Title", "Department", "Location", "Status", "Active Cases", "Max Cases"];
  const rows = advisors.map((a) => [
    a.reference,
    a.user?.name || "—",
    a.title,
    a.department || "—",
    a.location || "—",
    a.status,
    String(a.active_engagements_count),
    String(a.max_cases),
  ]);
  const stamp = new Date().toISOString().slice(0, 10);

  const doc = new jsPDF({ orientation: "landscape" });

  doc.setFontSize(16);
  doc.setTextColor(15, 61, 46); // #373461
  doc.text("Advisors", 14, 16);

  doc.setFontSize(10);
  doc.setTextColor(10, 31, 28);
  doc.text(`Generated ${stamp}`, 14, 22);
  doc.text(
    `Total ${analytics.total}  ·  Active ${analytics.active}  ·  Inactive ${analytics.inactive}  ·  Suspended ${analytics.suspended}  ·  Cases ${analytics.activeCases}/${analytics.capacity} (${analytics.utilization}% utilized)`,
    14,
    28
  );

  autoTable(doc, {
    startY: 34,
    head: [headers],
    body: rows,
    styles: { fontSize: 9, cellPadding: 3 },
    headStyles: { fillColor: [15, 61, 46], textColor: 255 },
    alternateRowStyles: { fillColor: [10, 31, 28, 0.03] },
  });

  doc.save(`advisors-${stamp}.pdf`);
}

export default function Index({ advisors, jobTitles, departments }: { advisors: any; jobTitles: string[]; departments: string[] }) {
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState(null);

  const createForm = useForm({ name: "", email: "", title: "", department: "", location: "", max_cases: 20 });
  const editForm = useForm({ title: "", department: "", location: "", status: "active", max_cases: 20 });

  function verifyAdvisor(advisor: any) {
    router.patch(route("admin.advisors.verify", advisor.id), {}, { preserveScroll: true });
  }

  function rejectAdvisor(advisor: any) {
    const verification_notes = window.prompt(
      "What should this advisor fix before their profile is verified?"
    );
    if (!verification_notes) return;
    router.patch(route("admin.advisors.reject", advisor.id), { verification_notes }, { preserveScroll: true });
  }

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const filteredAdvisors = useMemo(() => {
    const list = advisors ?? [];
    const term = search.trim().toLowerCase();

    return list.filter((a: any) => {
      const matchesStatus = statusFilter === "all" || a.status === statusFilter;
      const matchesSearch =
        !term ||
        a.user?.name?.toLowerCase().includes(term) ||
        a.reference?.toLowerCase().includes(term) ||
        a.title?.toLowerCase().includes(term) ||
        a.department?.toLowerCase().includes(term);

      return matchesStatus && matchesSearch;
    });
  }, [advisors, search, statusFilter]);

  const analytics = useMemo(() => {
    const list = filteredAdvisors ?? [];
    const total = list.length;
    const active = list.filter((a: any) => a.status === "active").length;
    const inactive = list.filter((a: any) => a.status === "inactive").length;
    const suspended = list.filter((a: any) => a.status === "suspended").length;
    const activeCases = list.reduce((sum: number, a: any) => sum + (a.open_cases_count ?? a.active_engagements_count ?? 0), 0);
    const capacity = list.reduce((sum: number, a: any) => sum + (a.max_cases || 0), 0);
    const utilization = capacity > 0 ? Math.round((activeCases / capacity) * 100) : 0;

    return { total, active, inactive, suspended, activeCases, capacity, utilization };
  }, [filteredAdvisors]);

  function submitCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    createForm.post(route("admin.advisors.store"), {
      onSuccess: () => { createForm.reset(); setCreating(false); },
    });
  }

  function openEdit(advisor: any) {
    setEditing(advisor);
    editForm.setData({
      title: advisor.title,
      department: advisor.department || "",
      location: advisor.location || "",
      status: advisor.status,
      max_cases: advisor.max_cases,
    });
  }

  function submitEdit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editing) return; // Guard clause: If there is no active client being edited, do nothing

    editForm.patch(route("admin.advisors.update", editing.id), {
      preserveScroll: true,
      onSuccess: () => setEditing(null),
    });
  }

  function destroy(advisor: any) {
    if (confirm(`Remove ${advisor.reference}? This can't be undone.`)) {
      router.delete(route("admin.advisors.destroy", advisor.id), { preserveScroll: true });
    }
  }

  return (
    <>
        <Head title="Advisors" />

        <div className="mb-3 md:mb-5">
            <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">Advisors</h1>
            <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
                Onboard, verify, and manage the advisors handling client cases and consultations.
            </p>
        </div>

        <div className="mb-4 grid grid-cols-3 gap-2 md:mb-5 md:gap-3 lg:grid-cols-6">
            {statCard("Total advisors", analytics.total)}
            {statCard("Active", analytics.active, STATUS_COLOR.active)}
            {statCard("Inactive", analytics.inactive, STATUS_COLOR.inactive)}
            {statCard("Suspended", analytics.suspended, STATUS_COLOR.suspended)}
            {statCard("Open cases", `${analytics.activeCases} / ${analytics.capacity}`)}
            {statCard("Utilization", `${analytics.utilization}%`, "#373461")}
        </div>

        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 md:mb-4 md:gap-3">
            <div className="flex w-full flex-wrap items-center gap-2 md:w-auto md:flex-1">
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name, reference, title, department…"
                  className="w-full rounded-xl border border-[#0A1F1C]/12 bg-white px-3 py-1.5 md:max-w-xs text-[12.5px] md:px-3.5 md:py-2 md:text-[13.5px] text-[#0A1F1C] focus:border-[#373461] focus:outline-none focus:ring-1 focus:ring-[#373461]/20"
                />
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="min-w-[8.5rem] flex-1 rounded-xl border border-[#0A1F1C]/12 bg-white px-2.5 py-1.5 text-[12.5px] text-[#0A1F1C] md:min-w-0 md:flex-none md:px-3.5 md:py-2 md:text-[13.5px] focus:border-[#373461] focus:outline-none focus:ring-1 focus:ring-[#373461]/20"
                >
                  <option value="all">All statuses</option>
                  {STATUS_OPTIONS.map((s) => (
                    <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
                  ))}
                </select>
                {(search || statusFilter !== "all") && (
                  <button
                    onClick={() => { setSearch(""); setStatusFilter("all"); }}
                    className="text-[13px] font-semibold text-[#0A1F1C]/40"
                  >
                    Clear filters
                  </button>
                )}
            </div>

            <div className="order-first ml-auto flex items-center gap-2 md:order-none md:ml-0 md:gap-3">
                <ExportMenu
                  onCsv={() => exportAdvisorsCsv(filteredAdvisors)}
                  onPdf={() => exportAdvisorsPdf(filteredAdvisors, analytics)}
                />
                <button onClick={() => setCreating(true)} className="rounded-xl bg-[#373461] px-3 py-1.5 text-[12.5px] font-semibold text-white md:px-4 md:py-2 md:text-[13.5px]">
                Invite advisor
                </button>
            </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white">
            <ResponsiveTable>
            <thead className="border-b border-[#0A1F1C]/8 bg-[#0A1F1C]/[0.02] text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">
                <tr>
                <th className="px-4 py-3">Reference</th>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Title</th>
                <th className="px-4 py-3">Department</th>
                <th className="px-4 py-3">Caseload</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Onboarding</th>
                <th className="px-4 py-3"></th>
                </tr>
            </thead>
            <tbody>
                {filteredAdvisors.length === 0 && (
                <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-[#0A1F1C]/40">
                    No advisors match these filters.
                    </td>
                </tr>
                )}
                {filteredAdvisors.map((a) => (
                <tr key={a.id} className="border-b border-[#0A1F1C]/6 last:border-0">
                    <td data-cell="title" className="px-4 py-3 font-medium">{a.reference}</td>
                    <td data-cell="meta" data-label="Name" className="px-4 py-3">{a.user?.name || "—"}</td>
                    <td data-cell="meta" data-label="Title" className="px-4 py-3">{a.title}</td>
                    <td data-cell="meta" data-label="Department" className="px-4 py-3">{a.department || "—"}</td>
                    <td data-cell="meta" data-label="Caseload" className="px-4 py-3">{a.open_cases_count ?? a.active_engagements_count} / {a.max_cases}</td>
                    <td data-cell="status" className="px-4 py-3">
                    <span className="text-[13px] font-semibold" style={{ color: STATUS_COLOR[a.status] }}>{a.status}</span>
                    </td>
                    <td data-cell="meta" data-label="Onboarding" className="px-4 py-3">
                    <div className="flex flex-wrap items-center justify-end gap-2 md:justify-start">
                        <span
                        className={`rounded-full px-2 py-0.5 text-[10.5px] font-medium md:px-2.5 md:py-1 md:text-[11px] ${VERIFICATION_COLOR[a.verification_status as VerificationStatus]}`}
                        title={a.verification_status === "rejected" ? a.verification_notes ?? undefined : undefined}
                        >
                        {VERIFICATION_LABEL[a.verification_status as VerificationStatus]}
                        </span>
                        {a.verification_status !== "verified" && (
                        <button
                            onClick={() => verifyAdvisor(a)}
                            title="Verify"
                            className="text-[11.5px] font-semibold text-[#373461] hover:underline"
                        >
                            Verify
                        </button>
                        )}
                        {a.verification_status === "pending" && (
                        <button
                            onClick={() => rejectAdvisor(a)}
                            title="Send back for changes"
                            className="text-[11.5px] font-semibold text-[#B3401F] hover:underline"
                        >
                            Reject
                        </button>
                        )}
                    </div>
                    </td>
                    <td data-cell="actions" className="px-4 py-3 text-right">
                    <RowActions
                        label={`Actions for ${a.reference}`}
                        actions={[
                            { label: "Edit", onClick: () => openEdit(a) },
                            { label: "Delete", tone: "danger", onClick: () => destroy(a) },
                        ]}
                    />
                    </td>
                </tr>
                ))}
            </tbody>
            </ResponsiveTable>
        </div>

        {creating && (
            <Modal title="Invite advisor" onClose={() => setCreating(false)}>
            <p className="mb-3 text-[12.5px] text-[#0A1F1C]/50">
                A password-setup email is sent right away. The advisor fills in the rest of their
                profile (location, bio, photo) themselves, and it lands here for review once submitted.
            </p>
            <form onSubmit={submitCreate} className="grid grid-cols-2 gap-3">
                <FloatingField id="create-name" label="Full name" className="col-span-2" required value={createForm.data.name} onChange={(v) => createForm.setData("name", v)} />
                <FloatingField id="create-email" label="Email" type="email" className="col-span-2" required value={createForm.data.email} onChange={(v) => createForm.setData("email", v)} />
                <FloatingSelect id="create-title" label="Title" required placeholder="Select title…" options={jobTitles ?? []} value={createForm.data.title} onChange={(v) => createForm.setData("title", v)} />
                <FloatingSelect id="create-department" label="Department" placeholder="Select department…" options={departments ?? []} value={createForm.data.department} onChange={(v) => createForm.setData("department", v)} />
                <FloatingField id="create-location" label="Location" value={createForm.data.location} onChange={(v) => createForm.setData("location", v)} />
                <FloatingField id="create-max-cases" label="Max cases" type="number" value={createForm.data.max_cases} onChange={(v) => createForm.setData("max_cases", v)} />
                <button disabled={createForm.processing} className="col-span-2 rounded-lg bg-[#373461] py-2 text-[13.5px] font-semibold text-white disabled:opacity-50">
                {createForm.processing ? "Sending invite…" : "Send invite"}
                </button>
            </form>
            </Modal>
        )}

        {editing && (
            <Modal title={`Edit ${editing.reference}`} onClose={() => setEditing(null)}>
            <form onSubmit={submitEdit} className="space-y-3">
                <FloatingSelect id="edit-title" label="Title" placeholder="Select title…" options={jobTitles ?? []} value={editForm.data.title} onChange={(v) => editForm.setData("title", v)} />
                <FloatingSelect id="edit-department" label="Department" placeholder="Select department…" options={departments ?? []} value={editForm.data.department} onChange={(v) => editForm.setData("department", v)} />
                <FloatingField id="edit-location" label="Location" value={editForm.data.location} onChange={(v) => editForm.setData("location", v)} />
                <FloatingSelect id="edit-status" label="Status" value={editForm.data.status} onChange={(v) => editForm.setData("status", v)} options={STATUS_OPTIONS} />
                <FloatingField id="edit-max-cases" label="Max cases" type="number" value={editForm.data.max_cases} onChange={(v) => editForm.setData("max_cases", v)} />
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
        {
            title: 'Advisors',
            href: route("admin.advisors.index"),
        },
    ],
};