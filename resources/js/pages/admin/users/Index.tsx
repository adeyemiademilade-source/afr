import { Head, Link, router, useForm, usePage } from "@inertiajs/react";
import { useEffect, useMemo, useRef, useState } from "react";
import Modal from "@/components/admin/modal";
import ResponsiveTable, { RowActions } from "@/components/responsive-table";

import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

import { route } from "ziggy-js";

// Per-role color for badges/stat-cards below. Keyed by role VALUE
// (matches UserRole::value on the backend) — separate from the actual
// list of roles that exist, which now comes from the `roles` prop
// (UserController::roleOptions(), sourced from the UserRole enum) rather
// than being hardcoded here too. A role with no entry here just falls
// back to the default color below rather than breaking, so adding a new
// role to the enum doesn't require touching this file to avoid a crash —
// only to pick a nicer color for it.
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

// Small 16px action icons — kept as plain inline SVG so this file has no
// icon-library dependency. All use currentColor so they inherit button color.
function IconPencil() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  );
}

function IconPower() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2v10" />
      <path d="M18.4 6.6a9 9 0 1 1-12.8 0" />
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

function formatDate(value: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

interface RoleOption {
  value: string;
  label: string;
}

// Floating label field — label sits inside the input until focused/filled,
// then floats above it. Matches the pattern used on the Advisors page.
function FloatingField({
  id,
  label,
  type = "text",
  value,
  onChange,
  className = "",
  required = false,
  helperText,
}: {
  id: string;
  label: string;
  type?: string;
  value: any;
  onChange: (value: string) => void;
  className?: string;
  required?: boolean;
  helperText?: string;
}) {
  return (
    <div className={className}>
      <div className="relative">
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
      {helperText && <p className="mt-1 text-[11.5px] text-[#0A1F1C]/40">{helperText}</p>}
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
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  className?: string;
}) {
  return (
    <div className={`relative ${className}`}>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="peer w-full rounded-lg border border-[#0A1F1C]/12 bg-white px-3 pb-2 pt-5 text-[13.5px] text-[#0A1F1C] focus:border-[#373461] focus:outline-none focus:ring-1 focus:ring-[#373461]/20"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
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
        className="flex items-center gap-1.5 rounded-xl border border-[#0A1F1C]/12 bg-white px-3 py-1.5 text-[12.5px] font-semibold md:px-4 md:py-2 md:text-[13.5px] text-[#0A1F1C]/70"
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

function exportUsersCsv(users: any[]) {
  const headers = ["Name", "Email", "Role", "Verified", "Status", "Joined"];

  const escapeCsv = (val: unknown) => {
    const str = String(val ?? "");
    return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };

  const rows = users.map((u) => [
    u.name,
    u.email,
    u.role,
    u.email_verified_at ? "Yes" : "No",
    u.disabled_at ? "Disabled" : "Active",
    formatDate(u.created_at),
  ]);

  const csv = [headers, ...rows].map((row) => row.map(escapeCsv).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const stamp = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `users-${stamp}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function exportUsersPdf(users: any[], analytics: { total: number; verified: number; unverified: number; disabled: number; roleCounts: Record<string, number> }) {
  const headers = ["Name", "Email", "Role", "Verified", "Status", "Joined"];
  const rows = users.map((u) => [
    u.name,
    u.email,
    u.role,
    u.email_verified_at ? "Yes" : "No",
    u.disabled_at ? "Disabled" : "Active",
    formatDate(u.created_at),
  ]);
  const stamp = new Date().toISOString().slice(0, 10);

  const doc = new jsPDF({ orientation: "landscape" });

  doc.setFontSize(16);
  doc.setTextColor(15, 61, 46); // #373461
  doc.text("Users", 14, 16);

  doc.setFontSize(10);
  doc.setTextColor(10, 31, 28);
  doc.text(`Generated ${stamp}`, 14, 22);
  const roleSummary = Object.entries(analytics.roleCounts)
    .map(([role, count]) => `${role} ${count}`)
    .join("  ·  ");
  doc.text(
    `Total ${analytics.total}  ·  Verified ${analytics.verified}  ·  Unverified ${analytics.unverified}  ·  Disabled ${analytics.disabled}  ·  ${roleSummary}`,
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

  doc.save(`users-${stamp}.pdf`);
}

export default function Index({ users, roles }: { users: any; roles: RoleOption[] }) {
  const { auth } = usePage().props as any;
  const currentUserId = auth?.user?.id;

  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<any>(null);

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [verifiedFilter, setVerifiedFilter] = useState("all"); // all | verified | unverified
  const [statusFilter, setStatusFilter] = useState("all"); // all | active | disabled

  // Default role for a brand-new user — was hardcoded to "customer",
  // which isn't one of UserRole's actual cases (admin/staff/client/
  // vendor/agent) and would've failed backend validation unless the
  // admin remembered to change the select first. roles[0] is whatever
  // UserRole::cases() lists first (currently 'admin' — see the enum),
  // so this is now guaranteed to be a real, valid role.
  const createForm = useForm({ name: "", email: "", password: "", role: roles[0]?.value ?? "" });
  const editForm = useForm({ name: "", email: "", role: roles[0]?.value ?? "", password: "" });

  const filteredUsers = useMemo(() => {
    const list = users ?? [];
    const term = search.trim().toLowerCase();

    return list.filter((u: any) => {
      const matchesRole = roleFilter === "all" || u.role === roleFilter;
      const matchesVerified =
        verifiedFilter === "all" ||
        (verifiedFilter === "verified" ? !!u.email_verified_at : !u.email_verified_at);
      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "disabled" ? !!u.disabled_at : !u.disabled_at);
      const matchesSearch =
        !term || u.name?.toLowerCase().includes(term) || u.email?.toLowerCase().includes(term);

      return matchesRole && matchesVerified && matchesStatus && matchesSearch;
    });
  }, [users, search, roleFilter, verifiedFilter, statusFilter]);

  const analytics = useMemo(() => {
    const list = filteredUsers ?? [];
    const total = list.length;
    const verified = list.filter((u: any) => !!u.email_verified_at).length;
    const unverified = total - verified;
    const disabled = list.filter((u: any) => !!u.disabled_at).length;
    const roleCounts: Record<string, number> = {};
    list.forEach((u: any) => {
      roleCounts[u.role] = (roleCounts[u.role] || 0) + 1;
    });

    return { total, verified, unverified, disabled, roleCounts };
  }, [filteredUsers]);

  // Filter dropdown's option list: every real role (from the `roles`
  // prop) unioned with any role value actually present in `users` — the
  // union matters if a user somehow has a role value that's since been
  // retired from the enum; without it, that user would be unfilterable
  // (present in the table, but no dropdown option ever matches them).
  const rolesPresent = useMemo(() => {
    const set = new Set<string>(roles.map((r) => r.value));
    (users ?? []).forEach((u: any) => set.add(u.role));
    return Array.from(set);
  }, [users, roles]);

  function submitCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    createForm.post(route("admin.users.store"), {
      onSuccess: () => { createForm.reset(); setCreating(false); },
    });
  }

  function openEdit(user: any) {
    setEditing(user);
    editForm.setData({ name: user.name, email: user.email, role: user.role, password: "" });
  }

  function submitEdit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editing) return; // Guard clause: nothing to save if no user is being edited

    editForm.patch(route("admin.users.update", editing.id), {
      preserveScroll: true,
      onSuccess: () => setEditing(null),
    });
  }

  function destroy(user: any) {
    if (confirm(`Remove ${user.name}? This can't be undone.`)) {
      router.delete(route("admin.users.destroy", user.id), { preserveScroll: true });
    }
  }

  function toggleStatus(user: any) {
    const message = user.disabled_at
      ? `Re-enable ${user.name}'s account? They'll be able to log in again.`
      : `Disable ${user.name}'s account? They won't be able to log in until you re-enable it.`;
    if (!confirm(message)) return;

    router.patch(route("admin.users.toggleStatus", user.id), {}, { preserveScroll: true });
  }

  return (
    <>
      <Head title="Users" />

      <div className="mb-3 md:mb-5">
        <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">Users</h1>
        <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
          Every staff, admin, and platform user account, with role and verification status.
        </p>
      </div>

      <div className="mb-4 grid grid-cols-3 gap-2 md:mb-5 md:gap-3 lg:grid-cols-6">
        {statCard("Total users", analytics.total)}
        {statCard("Verified", analytics.verified, "#373461")}
        {statCard("Unverified", analytics.unverified, "#B3401F")}
        {statCard("Disabled", analytics.disabled, "#B3401F")}
        {roles.slice(0, 2).map((r) => statCard(r.label, analytics.roleCounts[r.value] || 0, roleColor(r.value)))}
      </div>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 md:mb-4 md:gap-3">
        <div className="flex w-full flex-wrap items-center gap-2 md:w-auto md:flex-1">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name or email…"
            className="w-full rounded-xl border border-[#0A1F1C]/12 bg-white px-3 py-1.5 md:max-w-xs text-[12.5px] md:px-3.5 md:py-2 md:text-[13.5px] text-[#0A1F1C] focus:border-[#373461] focus:outline-none focus:ring-1 focus:ring-[#373461]/20"
          />
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="min-w-[8.5rem] flex-1 rounded-xl border border-[#0A1F1C]/12 bg-white px-2.5 py-1.5 text-[12.5px] text-[#0A1F1C] md:min-w-0 md:flex-none md:px-3.5 md:py-2 md:text-[13.5px] focus:border-[#373461] focus:outline-none focus:ring-1 focus:ring-[#373461]/20"
          >
            <option value="all">All roles</option>
            {rolesPresent.map((r) => (
              <option key={r} value={r}>{r.charAt(0).toUpperCase() + r.slice(1)}</option>
            ))}
          </select>
          <select
            value={verifiedFilter}
            onChange={(e) => setVerifiedFilter(e.target.value)}
            className="min-w-[8.5rem] flex-1 rounded-xl border border-[#0A1F1C]/12 bg-white px-2.5 py-1.5 text-[12.5px] text-[#0A1F1C] md:min-w-0 md:flex-none md:px-3.5 md:py-2 md:text-[13.5px] focus:border-[#373461] focus:outline-none focus:ring-1 focus:ring-[#373461]/20"
          >
            <option value="all">All verification</option>
            <option value="verified">Verified</option>
            <option value="unverified">Unverified</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="min-w-[8.5rem] flex-1 rounded-xl border border-[#0A1F1C]/12 bg-white px-2.5 py-1.5 text-[12.5px] text-[#0A1F1C] md:min-w-0 md:flex-none md:px-3.5 md:py-2 md:text-[13.5px] focus:border-[#373461] focus:outline-none focus:ring-1 focus:ring-[#373461]/20"
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="disabled">Disabled</option>
          </select>
          {(search || roleFilter !== "all" || verifiedFilter !== "all" || statusFilter !== "all") && (
            <button
              onClick={() => { setSearch(""); setRoleFilter("all"); setVerifiedFilter("all"); setStatusFilter("all"); }}
              className="text-[12px] font-semibold text-[#0A1F1C]/40 md:text-[13px]"
            >
              Clear filters
            </button>
          )}
        </div>

        <div className="order-first ml-auto flex items-center gap-2 md:order-none md:ml-0 md:gap-3">
          <ExportMenu
            onCsv={() => exportUsersCsv(filteredUsers)}
            onPdf={() => exportUsersPdf(filteredUsers, analytics)}
          />
          <button onClick={() => setCreating(true)} className="rounded-xl bg-[#373461] px-3 py-1.5 text-[12.5px] font-semibold text-white md:px-4 md:py-2 md:text-[13.5px]">
            Add user
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white">
        <ResponsiveTable>
          <thead className="border-b border-[#0A1F1C]/8 bg-[#0A1F1C]/[0.02] text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">
            <tr>
              <th className="px-4 py-3">User</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Verification</th>
              <th className="px-4 py-3">Joined</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {filteredUsers.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-[#0A1F1C]/40">
                  No users match these filters.
                </td>
              </tr>
            )}
            {filteredUsers?.map((u: any) => (
              <tr key={u.id} className="border-b border-[#0A1F1C]/6 last:border-0">
                <td data-cell="title" className="px-4 py-3">
                  <Link href={route("admin.users.show", u.id)} className="font-medium text-[#0A1F1C] hover:underline">
                    {u.name}
                  </Link>
                  <div data-rt-sub className="text-[12.5px] text-[#0A1F1C]/50">{u.email}</div>
                </td>
                <td data-cell="meta" data-label="Role" className="px-4 py-3">
                  <span className="text-[13px] font-semibold" style={{ color: roleColor(u.role) }}>{u.role}</span>
                </td>
                <td data-cell="status" className="px-4 py-3">
                  <div className="flex flex-col gap-0.5">
                    <span className={`text-[13px] font-semibold ${u.email_verified_at ? "text-[#373461]" : "text-[#B3401F]"}`}>
                      {u.email_verified_at ? "Verified" : "Unverified"}
                    </span>
                    <span className={`text-[12px] font-medium ${u.disabled_at ? "text-[#B3401F]" : "text-[#0A1F1C]/40"}`}>
                      {u.disabled_at ? "Disabled" : "Active"}
                    </span>
                  </div>
                </td>
                <td data-cell="meta" data-label="Joined" className="px-4 py-3 text-[#0A1F1C]/60">{formatDate(u.created_at)}</td>
                <td data-cell="actions" className="px-4 py-3 text-right">
                  <RowActions
                    label={`Actions for ${u.name}`}
                    actions={[
                      // The name is already the link on desktop, so View is phone-menu only.
                      { label: "View", href: route("admin.users.show", u.id), only: "mobile" },
                      { label: "Edit", icon: <IconPencil />, onClick: () => openEdit(u) },
                      {
                        label: u.disabled_at ? "Enable" : "Disable",
                        icon: <IconPower />,
                        tone: u.disabled_at ? "accent" : "caution",
                        onClick: () => toggleStatus(u),
                        hidden: u.id === currentUserId,
                      },
                      { label: "Delete", icon: <IconTrash />, tone: "danger", onClick: () => destroy(u) },
                    ]}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </ResponsiveTable>
      </div>

      {creating && (
        <Modal title="Add user" onClose={() => setCreating(false)}>
          <form onSubmit={submitCreate} className="space-y-3">
            <FloatingField id="create-name" label="Full name" required value={createForm.data.name} onChange={(v) => createForm.setData("name", v)} />
            <FloatingField id="create-email" label="Email" type="email" required value={createForm.data.email} onChange={(v) => createForm.setData("email", v)} />
            <FloatingField id="create-password" label="Password" type="password" required helperText="At least 12 characters, with upper and lower case letters, a number and a symbol." value={createForm.data.password} onChange={(v) => createForm.setData("password", v)} />
            <FloatingSelect id="create-role" label="Role" value={createForm.data.role} onChange={(v) => createForm.setData("role", v)} options={roles} />
            <button disabled={createForm.processing} className="w-full rounded-lg bg-[#373461] py-2 text-[13.5px] font-semibold text-white disabled:opacity-50">
              {createForm.processing ? "Saving…" : "Save user"}
            </button>
          </form>
        </Modal>
      )}

      {editing && (
        <Modal title={`Edit ${editing.name}`} onClose={() => setEditing(null)}>
          <form onSubmit={submitEdit} className="space-y-3">
            <FloatingField id="edit-name" label="Full name" required value={editForm.data.name} onChange={(v) => editForm.setData("name", v)} />
            <FloatingField id="edit-email" label="Email" type="email" required value={editForm.data.email} onChange={(v) => editForm.setData("email", v)} />
            <FloatingSelect id="edit-role" label="Role" value={editForm.data.role} onChange={(v) => editForm.setData("role", v)} options={roles} />
            <FloatingField id="edit-password" label="New password" type="password" helperText="Leave blank to keep the current password. To change it: at least 12 characters, with upper and lower case letters, a number and a symbol." value={editForm.data.password} onChange={(v) => editForm.setData("password", v)} />
            <button disabled={editForm.processing} className="w-full rounded-lg bg-[#373461] py-2 text-[13.5px] font-semibold text-white disabled:opacity-50">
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
      title: 'Users',
      href: '/admin/users',
    },
  ],
};