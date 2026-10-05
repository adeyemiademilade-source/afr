import { Head, Link, router, usePage } from "@inertiajs/react";
import { useEffect, useRef, useState } from "react";

import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

import { route } from "ziggy-js";

// Per-role color for badges below. Keyed by role VALUE (matches
// UserRole::value on the backend) — separate from the actual list of
// roles that exist, which now comes from the `roles` prop
// (UserController::roleOptions(), sourced from the UserRole enum) rather
// than being hardcoded here too — see Index.tsx, which made the same
// change. A role with no entry here just falls back to the default
// color below rather than breaking, so adding a new role to the enum
// doesn't require touching this file to avoid a crash — only to pick a
// nicer color for it.
const ROLE_COLOR: Record<string, string> = {
  admin: "#373461",
  staff: "#373461",
  vendor: "#C9A227",
  client: "rgba(10,31,28,0.5)",
  agent: "rgba(10,31,28,0.5)",
};

function roleColor(role: string) {
  return ROLE_COLOR[role] ?? "rgba(10,31,28,0.5)";
}

interface RoleOption {
  value: string;
  label: string;
}

function formatDate(value: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
}

function formatDateTime(value: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleString(undefined, { year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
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

function exportUserCsv(user: any) {
  const headers = ["Name", "Email", "Role", "Verified", "Status", "Joined", "Last updated"];
  const escapeCsv = (val: unknown) => {
    const str = String(val ?? "");
    return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };
  const row = [
    user.name,
    user.email,
    user.role,
    user.email_verified_at ? "Yes" : "No",
    user.disabled_at ? "Disabled" : "Active",
    formatDate(user.created_at),
    formatDate(user.updated_at),
  ];

  const csv = [headers, row].map((r) => r.map(escapeCsv).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `user-${user.id}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function exportUserPdf(user: any) {
  const doc = new jsPDF();

  doc.setFontSize(18);
  doc.setTextColor(15, 61, 46); // #373461
  doc.text(user.name, 14, 18);

  doc.setFontSize(11);
  doc.setTextColor(10, 31, 28);
  doc.text(user.email, 14, 26);

  autoTable(doc, {
    startY: 34,
    head: [["Field", "Value"]],
    body: [
      ["Role", user.role],
      ["Verified", user.email_verified_at ? "Yes" : "No"],
      ["Status", user.disabled_at ? "Disabled" : "Active"],
      ["Joined", formatDate(user.created_at)],
      ["Last updated", formatDate(user.updated_at)],
    ],
    styles: { fontSize: 10, cellPadding: 4 },
    headStyles: { fillColor: [15, 61, 46], textColor: 255 },
    columnStyles: { 0: { fontStyle: "bold", cellWidth: 50 } },
  });

  doc.save(`user-${user.id}.pdf`);
}

export default function Show({ user, roles }: { user: any; roles: RoleOption[] }) {
  const { auth } = usePage().props as any;
  const isSelf = auth?.user?.id === user.id;

  const [role, setRole] = useState(user.role);
  const [savingRole, setSavingRole] = useState(false);
  const roleChanged = role !== user.role;

  const [togglingVerification, setTogglingVerification] = useState(false);
  const [togglingStatus, setTogglingStatus] = useState(false);
  const isDisabled = !!user.disabled_at;

  function saveRole() {
    setSavingRole(true);
    router.patch(route("admin.users.updateRole", user.id), { role }, {
      preserveScroll: true,
      onFinish: () => setSavingRole(false),
    });
  }

  function toggleVerification() {
    setTogglingVerification(true);
    router.patch(route("admin.users.toggleVerification", user.id), {}, {
      preserveScroll: true,
      onFinish: () => setTogglingVerification(false),
    });
  }

  function toggleStatus() {
    const message = isDisabled
      ? `Re-enable ${user.name}'s account? They'll be able to log in again.`
      : `Disable ${user.name}'s account? They won't be able to log in until you re-enable it.`;
    if (!confirm(message)) return;

    setTogglingStatus(true);
    router.patch(route("admin.users.toggleStatus", user.id), {}, {
      preserveScroll: true,
      onFinish: () => setTogglingStatus(false),
    });
  }

  return (
    <>
      <Head title={user.name} />

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={route("admin.users.index")} className="text-[13.5px] font-semibold text-[#0A1F1C]/50">
          ← Back to users
        </Link>

        <div className="flex items-center gap-3">
          <button
            onClick={() => window.print()}
            className="rounded-xl border border-[#0A1F1C]/12 bg-white px-3 py-1.5 text-[12.5px] font-semibold md:px-4 md:py-2 md:text-[13.5px] text-[#0A1F1C]/70"
          >
            Print
          </button>
          <ExportMenu onCsv={() => exportUserCsv(user)} onPdf={() => exportUserPdf(user)} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Profile card */}
        <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-4 md:p-6 lg:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">{user.name}</h1>
              <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">{user.email}</p>
            </div>
            <div className="flex items-center gap-2">
              {isDisabled && (
                <span className="rounded-full bg-[#B3401F]/10 px-2.5 py-0.5 text-[11px] md:px-3 md:py-1 md:text-[12px] font-semibold text-[#B3401F]">
                  Disabled
                </span>
              )}
              <span
                className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold md:px-3 md:py-1 md:text-[12px]"
                style={{ color: roleColor(user.role), backgroundColor: `${roleColor(user.role)}14` }}
              >
                {user.role}
              </span>
            </div>
          </div>

          <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-[#0A1F1C]/8 pt-4 text-[12.5px] md:mt-6 md:gap-x-6 md:gap-y-4 md:pt-5 md:text-[13.5px]">
            <div>
              <dt className="text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">Verification</dt>
              <dd className="mt-1 flex items-center gap-2 font-medium">
                {user.email_verified_at ? (
                  <span className="text-[#373461]">Verified · {formatDate(user.email_verified_at)}</span>
                ) : (
                  <span className="text-[#B3401F]">Not verified</span>
                )}
                <button
                  onClick={toggleVerification}
                  disabled={togglingVerification}
                  className="print:hidden text-[12px] font-semibold text-[#0A1F1C]/40 underline decoration-dotted underline-offset-2 disabled:opacity-40"
                >
                  {togglingVerification ? "Saving…" : user.email_verified_at ? "Mark unverified" : "Mark verified"}
                </button>
              </dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">User ID</dt>
              <dd className="mt-1 font-medium text-[#0A1F1C]">#{user.id}</dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">Joined</dt>
              <dd className="mt-1 font-medium text-[#0A1F1C]">{formatDate(user.created_at)}</dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">Last updated</dt>
              <dd className="mt-1 font-medium text-[#0A1F1C]">{formatDateTime(user.updated_at)}</dd>
            </div>
          </dl>
        </div>

        <div className="space-y-5 print:hidden">
          {/* Role assignment card */}
          <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-4 md:p-6">
            <h2 className="text-[13.5px] font-semibold text-[#0A1F1C]">Role assignment</h2>
            <p className="mt-1 text-[12.5px] text-[#0A1F1C]/50">
              Change this user's role. This updates permissions immediately.
            </p>

            <div className="relative mt-4">
              <select
                id="role-assignment"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="peer w-full rounded-lg border border-[#0A1F1C]/12 bg-white px-3 pb-2 pt-5 text-[13.5px] text-[#0A1F1C] focus:border-[#373461] focus:outline-none focus:ring-1 focus:ring-[#373461]/20"
              >
                {roles.map((r) => (
                  <option key={r.value} value={r.value}>{r.label}</option>
                ))}
              </select>
              <label htmlFor="role-assignment" className="pointer-events-none absolute left-3 top-2 text-[11px] font-medium text-[#373461]/70">
                Role
              </label>
            </div>

            <button
              onClick={saveRole}
              disabled={!roleChanged || savingRole}
              className="mt-3 w-full rounded-lg bg-[#373461] py-1.5 text-[12.5px] font-semibold md:py-2 md:text-[13.5px] text-white disabled:opacity-40"
            >
              {savingRole ? "Saving…" : roleChanged ? "Update role" : "No changes"}
            </button>
          </div>

          {/* Account status card */}
          <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-4 md:p-6">
            <h2 className="text-[13.5px] font-semibold text-[#0A1F1C]">Account status</h2>
            <p className="mt-1 text-[12.5px] text-[#0A1F1C]/50">
              {isDisabled
                ? "This account is disabled and can't log in."
                : "This account is active and can log in normally."}
            </p>

            {isSelf ? (
              <p className="mt-4 text-[12.5px] text-[#0A1F1C]/40">
                You can't disable your own account.
              </p>
            ) : (
              <button
                onClick={toggleStatus}
                disabled={togglingStatus}
                className={`mt-4 w-full rounded-lg py-2 text-[13.5px] font-semibold disabled:opacity-40 ${
                  isDisabled
                    ? "bg-[#373461] text-white"
                    : "border border-[#B3401F]/30 bg-[#B3401F]/[0.06] text-[#B3401F]"
                }`}
              >
                {togglingStatus ? "Saving…" : isDisabled ? "Enable account" : "Disable account"}
              </button>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

Show.layout = {
  breadcrumbs: [
    { title: "Users", href: '/admin/users' },
    { title: "User", href: "#" },
  ],
};