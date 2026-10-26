import { Head, Link, router, useForm } from "@inertiajs/react";
import { attentionRow, attentionTitle } from "@/components/attention";
import ResponsiveTable, { RowActions } from "@/components/responsive-table";
import { useMemo, useState } from "react";
import Modal from "@/components/admin/modal";
import StatusBadge from "@/components/admin/status-badge";

import { route } from "ziggy-js";
import {
  Edit,
  Eye,
  Trash2,
  Download,
  Printer,
  FileText,
  Users,
  UserCheck,
  Clock,
  Gauge,
  Paperclip,
  ShieldCheck,
  XCircle,
} from "lucide-react";

const STATUS_OPTIONS = ["active", "inactive", "suspended"];
const STATUS_TONE: Record<string, string> = { active: "green", inactive: "gray", suspended: "red" };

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

const VERIFICATION_TONE: Record<VerificationStatus, string> = {
  pending: "gold",
  verified: "green",
  rejected: "red",
};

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
        className="peer w-full rounded-lg border border-[#0A1F1C]/12 bg-white px-3 pb-1.5 pt-4 text-[13.5px] text-[#0A1F1C] outline-none focus:border-[#373461]"
      />
      <label
        htmlFor={id}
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
        className="w-full rounded-lg border border-[#0A1F1C]/12 bg-white px-3 pb-1.5 pt-4 text-[13.5px] text-[#0A1F1C] outline-none focus:border-[#373461]"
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
      <label htmlFor={id} className="pointer-events-none absolute left-3 top-2.5 text-[10px] text-[#0A1F1C]/40">
        {label}
      </label>
    </div>
  );
}

type Analytics = {
  total: number;
  active: number;
  inactive: number;
  suspended: number;
  pendingReview: number;
  activeCases: number;
  capacity: number;
  utilization: number;
};

const EXPORT_HEADERS = ["Reference", "Name", "Email", "Title", "Department", "Location", "Status", "Onboarding", "Open Cases", "Max Cases"];

function exportRow(a: any) {
  return [
    a.reference,
    a.user?.name || "",
    a.user?.email || "",
    a.title,
    a.department || "",
    a.location || "",
    a.status,
    VERIFICATION_LABEL[a.verification_status as VerificationStatus] ?? a.verification_status ?? "",
    a.open_cases_count ?? a.active_engagements_count ?? 0,
    a.max_cases,
  ];
}

export default function Index({
  advisors,
  jobTitles,
  departments,
  linkableUsers = [],
}: {
  advisors: any;
  jobTitles: string[];
  departments: string[];
  linkableUsers?: { id: number; name: string; email: string; has_advisor?: boolean }[];
}) {
  // Agent accounts with no advisor record yet — the only ones that can be added.
  const awaitingSetup = linkableUsers.filter((u) => !u.has_advisor);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<any>(null);

  const createForm = useForm({ user_id: "", name: "", email: "", title: "", department: "", location: "", max_cases: 20 });
  const editForm = useForm({ title: "", department: "", location: "", status: "active", max_cases: 20 });

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  function verifyAdvisor(advisor: any) {
    router.patch(route("admin.advisors.verify", advisor.id), {}, { preserveScroll: true });
  }

  function rejectAdvisor(advisor: any) {
    const verification_notes = window.prompt("What should this advisor fix before their profile is verified?");
    if (!verification_notes) return;
    router.patch(route("admin.advisors.reject", advisor.id), { verification_notes }, { preserveScroll: true });
  }

  const filteredAdvisors = useMemo(() => {
    const list = advisors ?? [];
    const term = search.trim().toLowerCase();

    return list.filter((a: any) => {
      const matchesStatus = statusFilter === "all" || a.status === statusFilter;
      const matchesSearch =
        !term ||
        a.user?.name?.toLowerCase().includes(term) ||
        a.user?.email?.toLowerCase().includes(term) ||
        a.reference?.toLowerCase().includes(term) ||
        a.title?.toLowerCase().includes(term) ||
        a.department?.toLowerCase().includes(term);

      return matchesStatus && matchesSearch;
    });
  }, [advisors, search, statusFilter]);

  const analytics: Analytics = useMemo(() => {
    const list = filteredAdvisors ?? [];
    const total = list.length;
    const active = list.filter((a: any) => a.status === "active").length;
    const inactive = list.filter((a: any) => a.status === "inactive").length;
    const suspended = list.filter((a: any) => a.status === "suspended").length;
    const pendingReview = list.filter((a: any) => a.verification_status === "pending").length;
    const activeCases = list.reduce((sum: number, a: any) => sum + (a.open_cases_count ?? a.active_engagements_count ?? 0), 0);
    const capacity = list.reduce((sum: number, a: any) => sum + (a.max_cases || 0), 0);
    const utilization = capacity > 0 ? Math.round((activeCases / capacity) * 100) : 0;

    return { total, active, inactive, suspended, pendingReview, activeCases, capacity, utilization };
  }, [filteredAdvisors]);

  // Picking an existing agent account fills name/email from it; clearing the
  // pick goes back to inviting a brand-new login.
  function pickUser(userId: string) {
    const user = linkableUsers.find((u) => String(u.id) === userId);
    createForm.setData({
      ...createForm.data,
      user_id: userId,
      name: user ? user.name : "",
      email: user ? user.email : "",
    });
  }

  // Opens the Add advisor modal with this agent account already picked.
  function addFromAccount(userId: number) {
    pickUser(String(userId));
    setCreating(true);
  }

  function submitCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    // A linked account already has its own name/email — don't send them.
    createForm.transform((data) => (data.user_id ? { ...data, name: "", email: "" } : data));
    createForm.post(route("admin.advisors.store"), {
      onSuccess: () => {
        createForm.reset();
        setCreating(false);
      },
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
    if (!editing) return;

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

  function exportCsv() {
    const csvContent = [EXPORT_HEADERS, ...filteredAdvisors.map(exportRow)]
      .map((row) => row.map((cell: any) => `"${String(cell ?? "").replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `advisors-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  function handlePrint() {
    window.print();
  }

  async function exportPdf() {
    const { default: jsPDF } = await import("jspdf");
    const autoTable = (await import("jspdf-autotable")).default;
    const stamp = new Date().toISOString().slice(0, 10);

    const doc = new jsPDF({ orientation: "landscape" });
    doc.setFontSize(14);
    doc.text("Advisors", 14, 15);

    doc.setFontSize(9);
    doc.text(
      `Total ${analytics.total}  ·  Active ${analytics.active}  ·  Inactive ${analytics.inactive}  ·  Suspended ${analytics.suspended}  ·  Cases ${analytics.activeCases}/${analytics.capacity} (${analytics.utilization}% utilized)`,
      14,
      21
    );

    autoTable(doc, {
      startY: 26,
      head: [["Reference", "Name", "Email", "Title", "Department", "Location", "Status", "Onboarding", "Cases"]],
      body: filteredAdvisors.map((a: any) => [
        a.reference,
        a.user?.name || "—",
        a.user?.email || "—",
        a.title,
        a.department || "—",
        a.location || "—",
        a.status,
        VERIFICATION_LABEL[a.verification_status as VerificationStatus] ?? "—",
        `${a.open_cases_count ?? a.active_engagements_count ?? 0} / ${a.max_cases}`,
      ]),
      styles: { fontSize: 9 },
      headStyles: { fillColor: [15, 61, 46] },
    });

    doc.save(`advisors-${stamp}.pdf`);
  }

  const exportBtn =
    "flex items-center gap-1.5 rounded-xl border border-[#0A1F1C]/12 bg-white px-2.5 py-1.5 text-[12px] font-semibold md:px-3 md:py-2 md:text-[13px] text-[#0A1F1C]/70 hover:bg-[#0A1F1C]/[0.03]";

  return (
    <>
      <Head title="Advisors" />

      <div className="mb-3 md:mb-5 print:hidden">
        <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">Advisors</h1>
        <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
          Onboard, verify, and manage the advisors handling client cases and consultations.
        </p>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-2 md:mb-5 md:gap-3 md:grid-cols-4 print:hidden">
        <AnalyticsCard icon={<Users size={16} />} label="Total advisors" value={analytics.total} />
        <AnalyticsCard
          icon={<UserCheck size={16} />}
          label="Active"
          value={analytics.active}
          sub={`${analytics.inactive} inactive · ${analytics.suspended} suspended`}
        />
        <AnalyticsCard icon={<Clock size={16} />} label="Pending review" value={analytics.pendingReview} sub="awaiting verification" />
        <AnalyticsCard
          icon={<Gauge size={16} />}
          label="Open cases"
          value={`${analytics.activeCases} / ${analytics.capacity}`}
          sub={`${analytics.utilization}% utilized`}
        />
      </div>

      {awaitingSetup.length > 0 && (
        <div className="mb-4 rounded-2xl border border-[#C9A227]/30 bg-[#FBF3E1] p-3.5 md:mb-5 md:p-4 print:hidden">
          <div className="text-[13px] font-semibold text-[#8A6D1D]">
            {awaitingSetup.length} advisor account{awaitingSetup.length === 1 ? "" : "s"} awaiting setup
          </div>
          <p className="mt-0.5 text-[12px] leading-snug text-[#8A6D1D]/80">
            These users have the Agent role but no advisor record yet, so they can't be assigned work or complete their profile.
          </p>
          <ul className="mt-2.5 divide-y divide-[#C9A227]/20">
            {awaitingSetup.map((u) => (
              <li key={u.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="min-w-0 text-[12.5px] text-[#0A1F1C]">
                  <span className="font-medium">{u.name}</span>
                  <span className="ml-1.5 text-[#0A1F1C]/50">{u.email}</span>
                </span>
                <button
                  onClick={() => addFromAccount(u.id)}
                  className="rounded-lg bg-[#373461] px-3 py-1 text-[12px] font-semibold text-white"
                >
                  Add as advisor
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 md:mb-4 md:gap-3 print:hidden">
        <div className="flex items-center gap-3">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, title…"
            className="w-full rounded-xl border border-[#0A1F1C]/12 bg-white px-3 py-1.5 md:max-w-xs text-[12.5px] md:px-3.5 md:py-2 md:text-[13.5px] text-[#0A1F1C] focus:border-[#373461] focus:outline-none focus:ring-1 focus:ring-[#373461]/20"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="min-w-[8.5rem] flex-1 rounded-xl border border-[#0A1F1C]/12 bg-white px-2.5 py-1.5 text-[12.5px] text-[#0A1F1C] md:min-w-0 md:flex-none md:px-3.5 md:py-2 md:text-[13.5px] focus:border-[#373461] focus:outline-none focus:ring-1 focus:ring-[#373461]/20"
          >
            <option value="all">All statuses</option>
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          {(search || statusFilter !== "all") && (
            <button
              onClick={() => {
                setSearch("");
                setStatusFilter("all");
              }}
              className="whitespace-nowrap text-[12.5px] font-semibold text-[#0A1F1C]/40 hover:text-[#0A1F1C]/70 md:text-[13px]"
            >
              Clear
            </button>
          )}
        </div>

        <div className="order-first ml-auto flex items-center gap-2 md:order-none md:ml-0 md:gap-3">
          <button onClick={exportCsv} className={exportBtn}>
            <Download size={14} /> CSV
          </button>
          <button onClick={handlePrint} className={exportBtn}>
            <Printer size={14} /> Print
          </button>
          <button
            onClick={exportPdf}
            className="flex items-center gap-1.5 rounded-xl bg-[#373461] px-2.5 py-1.5 text-[12px] font-semibold md:px-3 md:py-2 md:text-[13px] text-white hover:bg-[#373461]/90"
          >
            <FileText size={14} /> PDF
          </button>
          <button
            onClick={() => setCreating(true)}
            className="rounded-xl bg-[#373461] px-2.5 py-1.5 text-[12px] font-semibold text-white hover:bg-[#373461]/90 md:px-3 md:py-2 md:text-[13px]"
          >
            Add advisor
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white print:rounded-none print:border-0">
        <ResponsiveTable>
          <thead className="border-b border-[#0A1F1C]/8 bg-[#0A1F1C]/[0.02] text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">
            <tr>
              <th className="px-4 py-3">Advisor</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Title</th>
              <th className="px-4 py-3">Department</th>
              <th className="px-4 py-3">Caseload</th>
              <th className="px-4 py-3">Onboarding</th>
              <th className="px-4 py-3 print:hidden"></th>
            </tr>
          </thead>
          <tbody>
            {filteredAdvisors.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-[#0A1F1C]/40">
                  No advisors match these filters.
                </td>
              </tr>
            )}
            {filteredAdvisors.map((a: any) => {
              const verification = (a.verification_status ?? "pending") as VerificationStatus;
              const caseload = a.open_cases_count ?? a.active_engagements_count ?? 0;

              return (
                <tr key={a.id} title={attentionTitle(a)} className={`border-b border-[#0A1F1C]/6 last:border-0 ${attentionRow(a)}`}>
                  <td data-cell="title" className="px-4 py-3">
                    <div className="text-[11px] font-medium text-[#0A1F1C]/40">{a.reference}</div>
                    <Link
                      href={route("admin.advisors.show", a.id)}
                      className="font-medium text-[#0A1F1C] hover:text-[#373461] hover:underline"
                      title={`View ${a.user?.name ?? a.reference}`}
                    >
                      {a.user?.name || "—"}
                    </Link>
                    <div data-rt-sub className="text-[12px] text-[#0A1F1C]/40">{a.user?.email || "—"}</div>
                    <div data-rt-sub className="text-[12px] text-[#0A1F1C]/40">{a.location || "—"}</div>
                  </td>
                  <td data-cell="status" className="px-4 py-3">
                    <StatusBadge label={a.status} tone={STATUS_TONE[a.status]} />
                  </td>
                  <td data-cell="meta" data-label="Title" className="px-4 py-3">{a.title}</td>
                  <td data-cell="meta" data-label="Department" className="px-4 py-3">{a.department || "—"}</td>
                  <td data-cell="meta" data-label="Caseload" className="px-4 py-3">
                    {caseload} / {a.max_cases}
                  </td>
                  <td data-cell="meta" data-label="Onboarding" className="px-4 py-3">
                    <div className="flex flex-wrap items-center justify-end gap-2 md:justify-start">
                      <span title={verification === "rejected" ? a.verification_notes ?? undefined : undefined}>
                        <StatusBadge label={VERIFICATION_LABEL[verification]} tone={VERIFICATION_TONE[verification]} />
                      </span>
                      {a.document_path ? (
                        <a
                          href={route("admin.advisors.document", a.id)}
                          target="_blank"
                          rel="noreferrer"
                          title={a.document_original_name ?? "View CV / certification"}
                          className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#373461] hover:underline print:hidden"
                        >
                          <Paperclip size={13} /> CV
                        </a>
                      ) : (
                        <span className="text-[11px] text-[#0A1F1C]/35 print:hidden">No CV</span>
                      )}
                    </div>
                  </td>
                  <td data-cell="actions" className="px-4 py-3 text-right print:hidden">
                    <RowActions
                      label={`Actions for ${a.reference}`}
                      actions={[
                        { label: "View", icon: <Eye size={16} />, tone: "accent", href: route("admin.advisors.show", a.id) },
                        { label: "Edit", icon: <Edit size={16} />, onClick: () => openEdit(a) },
                        {
                          label: "Verify",
                          icon: <ShieldCheck size={16} />,
                          tone: "accent",
                          hidden: verification === "verified",
                          onClick: () => verifyAdvisor(a),
                        },
                        {
                          label: "Reject",
                          icon: <XCircle size={16} />,
                          tone: "caution",
                          hidden: verification !== "pending",
                          onClick: () => rejectAdvisor(a),
                        },
                        { label: "Delete", icon: <Trash2 size={16} />, tone: "danger", onClick: () => destroy(a) },
                      ]}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </ResponsiveTable>
      </div>

      {creating && (
        <Modal
          title="Add advisor"
          onClose={() => {
            createForm.clearErrors();
            setCreating(false);
          }}
        >
          <p className="mb-3 text-[12.5px] text-[#0A1F1C]/50">
            Pick an account whose role is already Agent, or leave it blank to invite a brand-new login by email. Either way the
            advisor completes the rest of their profile (location, bio, photo, CV) on their first sign-in, and it lands here for
            review once submitted.
          </p>
          <form onSubmit={submitCreate} className="grid grid-cols-2 gap-3">
            <div className="relative col-span-2">
              <select
                id="create-user"
                value={createForm.data.user_id}
                onChange={(e) => pickUser(e.target.value)}
                className="w-full rounded-lg border border-[#0A1F1C]/12 bg-white px-3 pb-1.5 pt-4 text-[13.5px] text-[#0A1F1C] outline-none focus:border-[#373461]"
              >
                <option value="">Invite a new login instead</option>
                {linkableUsers.map((u) => (
                  <option key={u.id} value={u.id} disabled={!!u.has_advisor}>
                    {u.name} — {u.email}
                    {u.has_advisor ? " (already an advisor)" : ""}
                  </option>
                ))}
              </select>
              <label htmlFor="create-user" className="pointer-events-none absolute left-3 top-2.5 text-[10px] text-[#0A1F1C]/40">
                Existing advisor account
              </label>
            </div>
            {awaitingSetup.length === 0 && (
              <p className="col-span-2 -mt-1 text-[11.5px] text-[#0A1F1C]/40">
                {linkableUsers.length === 0
                  ? "No users have the Agent role yet. Change a user's role to Agent on the Users page and they'll appear here."
                  : "Every Agent account already has an advisor record."}
              </p>
            )}
            {!createForm.data.user_id && (
              <>
                <FloatingField id="create-name" label="Full name" className="col-span-2" required value={createForm.data.name} onChange={(v) => createForm.setData("name", v)} />
                <FloatingField id="create-email" label="Email" type="email" className="col-span-2" required value={createForm.data.email} onChange={(v) => createForm.setData("email", v)} />
              </>
            )}
            <FloatingSelect id="create-title" label="Title" required placeholder="Select title…" options={jobTitles ?? []} value={createForm.data.title} onChange={(v) => createForm.setData("title", v)} />
            <FloatingSelect id="create-department" label="Department" placeholder="Select department…" options={departments ?? []} value={createForm.data.department} onChange={(v) => createForm.setData("department", v)} />
            <FloatingField id="create-location" label="Location" value={createForm.data.location} onChange={(v) => createForm.setData("location", v)} />
            <FloatingField id="create-max-cases" label="Max cases" type="number" value={createForm.data.max_cases} onChange={(v) => createForm.setData("max_cases", v as any)} />
            {(jobTitles ?? []).length === 0 && (
              <p className="col-span-2 rounded-lg bg-[#FFF4E5] px-3 py-2 text-[12.5px] text-[#8A5A00]">
                No job titles are set up yet, so a title can't be chosen. Run JobTitleSeeder (and DepartmentSeeder) on this environment.
              </p>
            )}
            {Object.keys(createForm.errors).length > 0 && (
              <div className="col-span-2 rounded-lg bg-[#FDECE7] px-3 py-2 text-[12.5px] text-[#B3401F]">
                {Object.values(createForm.errors).map((m, i) => (
                  <p key={i}>{String(m)}</p>
                ))}
              </div>
            )}
            <button
              disabled={createForm.processing}
              className="col-span-2 w-full rounded-lg bg-[#373461] py-1.5 text-[12.5px] font-semibold md:py-2 md:text-[13.5px] text-white disabled:opacity-50"
            >
              {createForm.processing ? "Saving…" : createForm.data.user_id ? "Add advisor" : "Send invite"}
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
            <FloatingField id="edit-max-cases" label="Max cases" type="number" value={editForm.data.max_cases} onChange={(v) => editForm.setData("max_cases", v as any)} />
            <button
              disabled={editForm.processing}
              className="w-full rounded-lg bg-[#373461] py-1.5 text-[12.5px] font-semibold md:py-2 md:text-[13.5px] text-white disabled:opacity-50"
            >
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
      title: "Advisors",
      href: route("admin.advisors.index"),
    },
  ],
};