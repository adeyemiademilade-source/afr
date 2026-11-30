import { Head, Link, router, useForm, usePage } from "@inertiajs/react";
import { attentionRow, attentionTitle } from "@/components/attention";
import ResponsiveTable, { RowActions } from "@/components/responsive-table";
import { useEffect, useMemo, useRef, useState } from "react";
import Modal from "@/components/admin/modal";

import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

import { route } from "ziggy-js";

type LinkedUser = { id: number; name: string; email: string; phone: string | null };

type VerificationStatus = "pending" | "under_review" | "active" | "suspended" | "rejected";

type Vendor = {
  id: number;
  user_id: number | null;
  user: LinkedUser | null;
  name: string;
  contact_name: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  category: string | null;
  service_type: string | null;
  payment_term: string | null;
  bank_name: string | null;
  account_name: string | null;
  account_number: string | null;
  bank_details_updated_at: string | null;
  notes: string | null;
  document_path: string | null;
  document_original_name: string | null;
  is_active: boolean;
  verification_status: VerificationStatus;
  verification_notes: string | null;
  suspension_reason: string | null;
  profile_submitted_at: string | null;
  verified_at: string | null;
  verified_by: { id: number; name: string } | null;
  created_at: string | null;
};

const VERIFICATION_LABEL: Record<VerificationStatus, string> = {
  pending: "Pending",
  under_review: "Under review",
  active: "Active",
  suspended: "Suspended",
  rejected: "Changes requested",
};

const VERIFICATION_COLOR: Record<VerificationStatus, string> = {
  pending: "bg-[#C9A227]/10 text-[#8a6d16]",
  under_review: "bg-[#C9A227]/10 text-[#8a6d16]",
  active: "bg-[#373461]/10 text-[#373461]",
  suspended: "bg-[#B3401F]/10 text-[#B3401F]",
  rejected: "bg-[#B3401F]/10 text-[#B3401F]",
};

// Small 16px action icons — kept as plain inline SVG so this file has no
// icon-library dependency. All use currentColor so they inherit button color.
// Matches the set used on the Users page.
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

function IconPaperclip() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21.44 11.05 12.25 20.24a5.5 5.5 0 0 1-7.78-7.78l9.19-9.19a3.67 3.67 0 0 1 5.19 5.19l-9.2 9.19a1.83 1.83 0 0 1-2.6-2.6l8.49-8.48" />
    </svg>
  );
}

function formatDate(value: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

// Floating label field — label sits inside the input until focused/filled,
// then floats above it. Matches the pattern used on the Users page.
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

// Same floating-label pattern as FloatingField above, but for a <select>
// — used for category/service_type so admin picks from a seeded list
// (VendorCategorySeeder/VendorTypeSeeder) instead of typing free text.
function FloatingSelect({
  id,
  label,
  value,
  onChange,
  options,
  className = "",
  placeholder,
  helperText,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: string[];
  className?: string;
  placeholder?: string;
  helperText?: string;
}) {
  return (
    <div className={className}>
      <div className="relative">
        <select
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="peer w-full rounded-lg border border-[#0A1F1C]/12 bg-white px-3 pb-2 pt-5 text-[13.5px] text-[#0A1F1C] focus:border-[#373461] focus:outline-none focus:ring-1 focus:ring-[#373461]/20"
        >
          <option value="">{placeholder ?? "—"}</option>
          {options.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
        <label htmlFor={id} className="pointer-events-none absolute left-3 top-2 text-[11px] font-medium text-[#373461]/70">
          {label}
        </label>
      </div>
      {helperText && <p className="mt-1 text-[11.5px] text-[#0A1F1C]/40">{helperText}</p>}
    </div>
  );
}

function FloatingTextarea({
  id,
  label,
  value,
  onChange,
  className = "",
  rows = 2,
}: {
  id: string;
  label: string;
  value: any;
  onChange: (value: string) => void;
  className?: string;
  rows?: number;
}) {
  return (
    <div className={className}>
      <div className="relative">
        <textarea
          id={id}
          placeholder=" "
          rows={rows}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="peer w-full rounded-lg border border-[#0A1F1C]/12 bg-white px-3 pb-2 pt-5 text-[13.5px] text-[#0A1F1C] placeholder-transparent focus:border-[#373461] focus:outline-none focus:ring-1 focus:ring-[#373461]/20"
        />
        <label
          htmlFor={id}
          className="pointer-events-none absolute left-3 top-2 text-[11px] font-medium text-[#0A1F1C]/40 transition-all duration-150 peer-placeholder-shown:top-5 peer-placeholder-shown:text-[13.5px] peer-placeholder-shown:text-[#0A1F1C]/35 peer-focus:top-2 peer-focus:text-[11px] peer-focus:text-[#373461]"
        >
          {label}
        </label>
      </div>
    </div>
  );
}

// File input for the vendor's CV/certification upload. Styled to sit
// alongside the floating-label fields above rather than as a bare
// <input type="file">. Shows the currently-stored file (with a link to
// view it) when editing, and swaps to "will replace" copy once a new
// file is chosen.
function FloatingFileInput({
  id,
  label,
  onChange,
  currentName,
  currentUrl,
  className = "",
}: {
  id: string;
  label: string;
  onChange: (file: File | null) => void;
  currentName?: string | null;
  currentUrl?: string;
  className?: string;
}) {
  const [fileName, setFileName] = useState<string | null>(null);

  return (
    <div className={className}>
      <label
        htmlFor={id}
        className="flex cursor-pointer items-center justify-between rounded-lg border border-dashed border-[#0A1F1C]/20 bg-[#0A1F1C]/[0.02] px-3 py-2.5 text-[13px] hover:border-[#373461]/40"
      >
        <span className="flex items-center gap-2 text-[#0A1F1C]/60">
          <IconPaperclip />
          {fileName ?? label}
        </span>
        <span className="text-[11.5px] font-semibold text-[#373461]">{fileName ? "Change" : "Upload"}</span>
      </label>
      <input
        id={id}
        type="file"
        accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0] ?? null;
          setFileName(file?.name ?? null);
          onChange(file);
        }}
      />
      {!fileName && currentName && (
        <p className="mt-1 text-[11.5px] text-[#0A1F1C]/40">
          Current file:{" "}
          {currentUrl ? (
            <a href={currentUrl} target="_blank" rel="noreferrer" className="font-medium text-[#373461] hover:underline">
              {currentName}
            </a>
          ) : (
            currentName
          )}
          {" · "}choose a new file to replace it.
        </p>
      )}
      {!fileName && !currentName && (
        <p className="mt-1 text-[11.5px] text-[#0A1F1C]/40">CV, certification, or similar — PDF, Word, or image, up to 10MB.</p>
      )}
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

function exportVendorsCsv(vendors: Vendor[]) {
  const headers = ["Name", "Category", "Contact", "Email", "Phone", "Status", "Added"];

  const escapeCsv = (val: unknown) => {
    const str = String(val ?? "");
    return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };

  const rows = vendors.map((v) => [
    v.name,
    v.category ?? "",
    v.contact_name ?? "",
    v.email ?? "",
    v.phone ?? "",
    v.is_active ? "Active" : "Inactive",
    formatDate(v.created_at),
  ]);

  const csv = [headers, ...rows].map((row) => row.map(escapeCsv).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const stamp = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `vendors-${stamp}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function exportVendorsPdf(vendors: Vendor[], analytics: { total: number; active: number; inactive: number; withDocument: number }) {
  const headers = ["Name", "Category", "Contact", "Email", "Phone", "Status", "Added"];
  const rows = vendors.map((v) => [
    v.name,
    v.category ?? "",
    v.contact_name ?? "",
    v.email ?? "",
    v.phone ?? "",
    v.is_active ? "Active" : "Inactive",
    formatDate(v.created_at),
  ]);
  const stamp = new Date().toISOString().slice(0, 10);

  const doc = new jsPDF({ orientation: "landscape" });

  doc.setFontSize(16);
  doc.setTextColor(15, 61, 46); // #373461
  doc.text("Vendors", 14, 16);

  doc.setFontSize(10);
  doc.setTextColor(10, 31, 28);
  doc.text(`Generated ${stamp}`, 14, 22);
  doc.text(
    `Total ${analytics.total}  ·  Active ${analytics.active}  ·  Inactive ${analytics.inactive}  ·  With document ${analytics.withDocument}`,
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

  doc.save(`vendors-${stamp}.pdf`);
}

// Fills in what we already know about a linked user account once one is
// selected in the vendor form — saves re-typing a contact name/email/phone
// that's already on file. Only overwrites `name` (the vendor/company name)
// if it's still blank, since that's often different from the linked
// person's own name and shouldn't clobber something the admin already typed.
function applyLinkedUser(
  form: { data: typeof emptyForm; setData: (key: any, value: any) => void },
  linkableUsers: LinkedUser[],
  userId: string
) {
  form.setData("user_id", userId);

  const user = linkableUsers.find((u) => String(u.id) === userId);
  if (!user) return;

  form.setData("contact_name", user.name);
  form.setData("email", user.email);
  if (user.phone) form.setData("phone", user.phone);
  if (!form.data.name) form.setData("name", user.name);
}

const emptyForm = {
  user_id: "",
  name: "",
  contact_name: "",
  email: "",
  phone: "",
  address: "",
  category: "",
  service_type: "",
  payment_term: "",
  bank_name: "",
  account_name: "",
  account_number: "",
  notes: "",
  document: null as File | null,
};

/** Admin-only shortcut to the partnership agreement editor (the route is admin-only too). */
function AgreementLink() {
  const role = (usePage().props as { auth?: { user?: { role?: string } | null } }).auth?.user?.role;
  if (role !== "admin") return null;

  return (
    <Link
      href={route("admin.vendor-agreement.edit")}
      className="rounded-xl border border-[#0A1F1C]/12 bg-white px-3 py-1.5 text-[12.5px] font-semibold text-[#0A1F1C]/75 hover:bg-[#0A1F1C]/[0.03] md:px-4 md:py-2 md:text-[13.5px]"
    >
      Partnership agreement
    </Link>
  );
}

export default function VendorsIndex({
  vendors,
  linkableUsers,
  vendorCategories,
  vendorTypes,
}: {
  vendors: Vendor[];
  linkableUsers: LinkedUser[];
  vendorCategories: string[];
  vendorTypes: string[];
}) {
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Vendor | null>(null);

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all"); // all | active | inactive

  const createForm = useForm(emptyForm);
  const editForm = useForm(emptyForm);

  const filteredVendors = useMemo(() => {
    const list = vendors ?? [];
    const term = search.trim().toLowerCase();

    return list.filter((v) => {
      const matchesCategory = categoryFilter === "all" || v.category === categoryFilter;
      const matchesStatus =
        statusFilter === "all" || (statusFilter === "active" ? v.is_active : !v.is_active);
      const matchesSearch =
        !term ||
        v.name?.toLowerCase().includes(term) ||
        v.email?.toLowerCase().includes(term) ||
        v.contact_name?.toLowerCase().includes(term);

      return matchesCategory && matchesStatus && matchesSearch;
    });
  }, [vendors, search, categoryFilter, statusFilter]);

  const analytics = useMemo(() => {
    const list = filteredVendors ?? [];
    const total = list.length;
    const active = list.filter((v) => v.is_active).length;
    const inactive = total - active;
    const withDocument = list.filter((v) => !!v.document_path).length;
    const pendingReview = list.filter((v) => v.verification_status === "pending" || v.verification_status === "under_review").length;

    return { total, active, inactive, withDocument, pendingReview };
  }, [filteredVendors]);

  // Category filter's option list — every distinct, non-empty category
  // actually present on a vendor record. Categories are a free-text
  // field (not an enum), so this is derived from the data rather than
  // hardcoded.
  const categoriesPresent = useMemo(() => {
    const set = new Set<string>();
    (vendors ?? []).forEach((v) => { if (v.category) set.add(v.category); });
    return Array.from(set).sort();
  }, [vendors]);

  function openCreate() {
    createForm.reset();
    createForm.clearErrors();
    setCreating(true);
  }

  function submitCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    createForm.post(route("admin.vendors.store"), {
      forceFormData: true,
      onSuccess: () => { createForm.reset(); setCreating(false); },
    });
  }

  function openEdit(vendor: Vendor) {
    setEditing(vendor);
    editForm.clearErrors();
    editForm.setData({
      user_id: vendor.user_id ? String(vendor.user_id) : "",
      name: vendor.name,
      contact_name: vendor.contact_name ?? "",
      email: vendor.email ?? "",
      phone: vendor.phone ?? "",
      address: vendor.address ?? "",
      category: vendor.category ?? "",
      service_type: vendor.service_type ?? "",
      payment_term: vendor.payment_term ?? "",
      bank_name: vendor.bank_name ?? "",
      account_name: vendor.account_name ?? "",
      account_number: vendor.account_number ?? "",
      notes: vendor.notes ?? "",
      document: null,
    });
  }

  function submitEdit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editing) return; // Guard clause: nothing to save if no vendor is being edited

    editForm.patch(route("admin.vendors.update", editing.id), {
      forceFormData: true,
      preserveScroll: true,
      onSuccess: () => setEditing(null),
    });
  }

  function destroy(vendor: Vendor) {
    if (confirm(`Remove ${vendor.name}? This can't be undone.`)) {
      router.delete(route("admin.vendors.destroy", vendor.id), { preserveScroll: true });
    }
  }

  function toggleStatus(vendor: Vendor) {
    const message = vendor.is_active
      ? `Deactivate ${vendor.name}? They'll be marked inactive until you re-enable them.`
      : `Reactivate ${vendor.name}?`;
    if (!confirm(message)) return;

    router.patch(route("admin.vendors.toggleStatus", vendor.id), {}, { preserveScroll: true });
  }

  function handleCreateLogin(vendor: Vendor) {
    const email = window.prompt(`Email address for ${vendor.name}'s login:`, vendor.email ?? "");
    if (!email) return;
    router.post(
      route("admin.vendors.create-login", vendor.id),
      { email, name: vendor.contact_name || vendor.name },
      { preserveScroll: true }
    );
  }

  return (
    <>
      <Head title="Vendors" />

      <div className="mb-3 md:mb-5">
        <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">Vendors</h1>
        <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
          Onboard, screen, activate and manage the vendors fulfilling client jobs.
        </p>
      </div>

      <div className="mb-4 grid grid-cols-3 gap-2 md:mb-5 md:gap-3 md:grid-cols-5">
        {statCard("Total vendors", analytics.total)}
        {statCard("Pending review", analytics.pendingReview, "#8a6d16")}
        {statCard("Active", analytics.active, "#373461")}
        {statCard("Inactive", analytics.inactive, "#B3401F")}
        {statCard("With CV/certification", analytics.withDocument, "#C9A227")}
      </div>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 md:mb-4 md:gap-3">
        <div className="flex w-full flex-wrap items-center gap-2 md:w-auto md:flex-1">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, contact, or email…"
            className="w-full rounded-xl border border-[#0A1F1C]/12 bg-white px-3 py-1.5 md:max-w-xs text-[12.5px] md:px-3.5 md:py-2 md:text-[13.5px] text-[#0A1F1C] focus:border-[#373461] focus:outline-none focus:ring-1 focus:ring-[#373461]/20"
          />
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="min-w-[8.5rem] flex-1 rounded-xl border border-[#0A1F1C]/12 bg-white px-2.5 py-1.5 text-[12.5px] text-[#0A1F1C] md:min-w-0 md:flex-none md:px-3.5 md:py-2 md:text-[13.5px] focus:border-[#373461] focus:outline-none focus:ring-1 focus:ring-[#373461]/20"
          >
            <option value="all">All categories</option>
            {categoriesPresent.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="min-w-[8.5rem] flex-1 rounded-xl border border-[#0A1F1C]/12 bg-white px-2.5 py-1.5 text-[12.5px] text-[#0A1F1C] md:min-w-0 md:flex-none md:px-3.5 md:py-2 md:text-[13.5px] focus:border-[#373461] focus:outline-none focus:ring-1 focus:ring-[#373461]/20"
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
          {(search || categoryFilter !== "all" || statusFilter !== "all") && (
            <button
              onClick={() => { setSearch(""); setCategoryFilter("all"); setStatusFilter("all"); }}
              className="text-[13px] font-semibold text-[#0A1F1C]/40"
            >
              Clear filters
            </button>
          )}
        </div>

        <div className="order-first ml-auto flex items-center gap-2 md:order-none md:ml-0 md:gap-3">
          <ExportMenu
            onCsv={() => exportVendorsCsv(filteredVendors)}
            onPdf={() => exportVendorsPdf(filteredVendors, analytics)}
          />
          <AgreementLink />
          <button onClick={openCreate} className="rounded-xl bg-[#373461] px-3 py-1.5 text-[12.5px] font-semibold text-white md:px-4 md:py-2 md:text-[13.5px]">
            Add vendor
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white">
        <ResponsiveTable>
          <thead className="border-b border-[#0A1F1C]/8 bg-[#0A1F1C]/[0.02] text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">
            <tr>
              <th className="px-4 py-3">Vendor</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Linked user</th>
              <th className="px-4 py-3">Document</th>
              <th className="px-4 py-3">Verification</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Added</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {filteredVendors.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-[#0A1F1C]/40">
                  No vendors match these filters.
                </td>
              </tr>
            )}
            {filteredVendors.map((v) => (
              <tr key={v.id} title={attentionTitle(v)} className={`border-b border-[#0A1F1C]/6 last:border-0 ${attentionRow(v)}`}>
                <td data-cell="title" className="px-4 py-3">
                  <div className="font-medium text-[#0A1F1C]">
                    <Link href={route("admin.vendors.show", v.id)} className="hover:underline">
                      {v.name}
                    </Link>
                  </div>
                  <div data-rt-sub className="text-[12.5px] text-[#0A1F1C]/50">
                    {v.contact_name ?? v.email ?? v.phone ?? "—"}
                  </div>
                </td>
                <td data-cell="meta" data-label="Category" className="px-4 py-3 text-[#0A1F1C]/70">{v.category ?? "—"}</td>
                <td data-cell="meta" data-label="Linked user" className="px-4 py-3 text-[#0A1F1C]/70">
                  {v.user ? (
                    v.user.name
                  ) : (
                    <button
                      onClick={() => handleCreateLogin(v)}
                      className="text-[12px] font-semibold text-[#373461] hover:underline"
                    >
                      Create login
                    </button>
                  )}
                </td>
                <td data-cell="meta" data-label="Document" className="px-4 py-3">
                  {v.document_path ? (
                    <a
                      href={route("admin.vendors.document", v.id)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[#373461] hover:underline"
                    >
                      <IconPaperclip /> View
                    </a>
                  ) : (
                    <span className="text-[#0A1F1C]/40">—</span>
                  )}
                </td>
                <td data-cell="meta" data-label="Verification" className="px-4 py-3">
                  <div className="flex flex-wrap items-center justify-end gap-2 md:justify-start">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10.5px] font-medium md:px-2.5 md:py-1 md:text-[11px] ${VERIFICATION_COLOR[v.verification_status]}`}
                      title={v.verification_status === "rejected" ? v.verification_notes ?? undefined : v.verification_status === "suspended" ? v.suspension_reason ?? undefined : undefined}
                    >
                      {VERIFICATION_LABEL[v.verification_status]}
                    </span>
                    {(v.verification_status === "pending" || v.verification_status === "under_review") && (
                      <Link
                        href={route("admin.vendors.show", v.id)}
                        title="Open the onboarding checklist"
                        className="text-[11.5px] font-semibold text-[#373461] hover:underline"
                      >
                        Review
                      </Link>
                    )}
                  </div>
                </td>
                <td data-cell="status" className="px-4 py-3">
                  <span
                    className={`text-[13px] font-semibold ${v.is_active ? "text-[#373461]" : "text-[#B3401F]"}`}
                  >
                    {v.is_active ? "Active" : "Inactive"}
                  </span>
                </td>
                <td data-cell="meta" data-label="Added" className="px-4 py-3 text-[#0A1F1C]/60">{formatDate(v.created_at)}</td>
                <td data-cell="actions" className="px-4 py-3 text-right">
                  <RowActions
                    label={`Actions for ${v.name}`}
                    actions={[
                      { label: "View", href: route("admin.vendors.show", v.id), only: "mobile" },
                      { label: "Edit", icon: <IconPencil />, onClick: () => openEdit(v) },
                      {
                        label: v.is_active ? "Deactivate" : "Activate",
                        icon: <IconPower />,
                        tone: v.is_active ? "caution" : "accent",
                        onClick: () => toggleStatus(v),
                      },
                      { label: "Delete", icon: <IconTrash />, tone: "danger", onClick: () => destroy(v) },
                    ]}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </ResponsiveTable>
      </div>

      {creating && (
        <Modal title="Add vendor" onClose={() => setCreating(false)}>
          <form onSubmit={submitCreate} className="space-y-3">
            <div className="relative">
              <select
                id="create-user"
                value={createForm.data.user_id}
                onChange={(e) => applyLinkedUser(createForm, linkableUsers, e.target.value)}
                className="peer w-full rounded-lg border border-[#0A1F1C]/12 bg-white px-3 pb-2 pt-5 text-[13.5px] text-[#0A1F1C] focus:border-[#373461] focus:outline-none focus:ring-1 focus:ring-[#373461]/20"
              >
                <option value="">No linked user account</option>
                {linkableUsers.map((u) => (
                  <option key={u.id} value={u.id}>{u.name} — {u.email}</option>
                ))}
              </select>
              <label htmlFor="create-user" className="pointer-events-none absolute left-3 top-2 text-[11px] font-medium text-[#373461]/70">
                Linked user account
              </label>
            </div>
            <p className="-mt-2 text-[11.5px] text-[#0A1F1C]/40">Selecting an account fills in the contact name, email, and phone below.</p>
            <FloatingField id="create-name" label="Vendor name" required value={createForm.data.name} onChange={(v) => createForm.setData("name", v)} />
            <div className="grid grid-cols-2 gap-3">
              <FloatingField id="create-contact" label="Contact name" value={createForm.data.contact_name} onChange={(v) => createForm.setData("contact_name", v)} />
              <FloatingField id="create-email" label="Email" type="email" value={createForm.data.email} onChange={(v) => createForm.setData("email", v)} />
              <FloatingField id="create-phone" label="Phone" value={createForm.data.phone} onChange={(v) => createForm.setData("phone", v)} />
              <FloatingSelect id="create-category" label="Category" placeholder="Select category…" options={vendorCategories ?? []} value={createForm.data.category} onChange={(v) => createForm.setData("category", v)} />
            </div>
            <FloatingField id="create-address" label="Address" value={createForm.data.address} onChange={(v) => createForm.setData("address", v)} />
            <div className="grid grid-cols-2 gap-3">
              <FloatingSelect id="create-service-type" label="Service type" placeholder="Select service type…" options={vendorTypes ?? []} value={createForm.data.service_type} onChange={(v) => createForm.setData("service_type", v)} />
              <FloatingField id="create-payment-term" label="Payment term" helperText="e.g. Net 30" value={createForm.data.payment_term} onChange={(v) => createForm.setData("payment_term", v)} />
            </div>

            {/* Payout details — what Admin\VendorPaymentController pays
                against. Usually the vendor fills these in themselves on
                /admin/my-profile; this is here for vendors admin onboards
                directly. */}
            <div className="rounded-xl border border-[#0A1F1C]/10 bg-[#0A1F1C]/[0.02] p-3">
              <div className="mb-2 text-[12.5px] font-semibold text-[#0A1F1C]">Account details</div>
              <div className="space-y-3">
                <FloatingField id="create-bank-name" label="Bank name" value={createForm.data.bank_name} onChange={(v) => createForm.setData("bank_name", v)} />
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <FloatingField id="create-account-name" label="Account name" helperText="Name on the account" value={createForm.data.account_name} onChange={(v) => createForm.setData("account_name", v)} />
                  <FloatingField id="create-account-number" label="Account number" value={createForm.data.account_number} onChange={(v) => createForm.setData("account_number", v.replace(/[^0-9]/g, ""))} />
                </div>
              </div>
            </div>
            <FloatingTextarea id="create-notes" label="Notes" value={createForm.data.notes} onChange={(v) => createForm.setData("notes", v)} />
            <FloatingFileInput
              id="create-document"
              label="Upload CV or certification"
              onChange={(file) => createForm.setData("document", file)}
            />
            <button disabled={createForm.processing} className="w-full rounded-lg bg-[#373461] py-1.5 text-[12.5px] font-semibold md:py-2 md:text-[13.5px] text-white disabled:opacity-50">
              {createForm.processing ? "Saving…" : "Save vendor"}
            </button>
          </form>
        </Modal>
      )}

      {editing && (
        <Modal title={`Edit ${editing.name}`} onClose={() => setEditing(null)}>
          <form onSubmit={submitEdit} className="space-y-3">
            <div className="relative">
              <select
                id="edit-user"
                value={editForm.data.user_id}
                onChange={(e) => applyLinkedUser(editForm, linkableUsers, e.target.value)}
                className="peer w-full rounded-lg border border-[#0A1F1C]/12 bg-white px-3 pb-2 pt-5 text-[13.5px] text-[#0A1F1C] focus:border-[#373461] focus:outline-none focus:ring-1 focus:ring-[#373461]/20"
              >
                <option value="">No linked user account</option>
                {linkableUsers.map((u) => (
                  <option key={u.id} value={u.id}>{u.name} — {u.email}</option>
                ))}
              </select>
              <label htmlFor="edit-user" className="pointer-events-none absolute left-3 top-2 text-[11px] font-medium text-[#373461]/70">
                Linked user account
              </label>
            </div>
            <p className="-mt-2 text-[11.5px] text-[#0A1F1C]/40">Selecting an account fills in the contact name, email, and phone below.</p>
            <FloatingField id="edit-name" label="Vendor name" required value={editForm.data.name} onChange={(v) => editForm.setData("name", v)} />
            <div className="grid grid-cols-2 gap-3">
              <FloatingField id="edit-contact" label="Contact name" value={editForm.data.contact_name} onChange={(v) => editForm.setData("contact_name", v)} />
              <FloatingField id="edit-email" label="Email" type="email" value={editForm.data.email} onChange={(v) => editForm.setData("email", v)} />
              <FloatingField id="edit-phone" label="Phone" value={editForm.data.phone} onChange={(v) => editForm.setData("phone", v)} />
              <FloatingSelect id="edit-category" label="Category" placeholder="Select category…" options={vendorCategories ?? []} value={editForm.data.category} onChange={(v) => editForm.setData("category", v)} />
            </div>
            <FloatingField id="edit-address" label="Address" value={editForm.data.address} onChange={(v) => editForm.setData("address", v)} />
            <div className="grid grid-cols-2 gap-3">
              <FloatingSelect id="edit-service-type" label="Service type" placeholder="Select service type…" options={vendorTypes ?? []} value={editForm.data.service_type} onChange={(v) => editForm.setData("service_type", v)} />
              <FloatingField id="edit-payment-term" label="Payment term" helperText="e.g. Net 30" value={editForm.data.payment_term} onChange={(v) => editForm.setData("payment_term", v)} />
            </div>

            {/* Payout details — what Admin\VendorPaymentController pays
                against. Usually the vendor fills these in themselves on
                /admin/my-profile; this is here for vendors admin onboards
                directly. */}
            <div className="rounded-xl border border-[#0A1F1C]/10 bg-[#0A1F1C]/[0.02] p-3">
              <div className="mb-2 text-[12.5px] font-semibold text-[#0A1F1C]">Account details</div>
              <div className="space-y-3">
                <FloatingField id="edit-bank-name" label="Bank name" value={editForm.data.bank_name} onChange={(v) => editForm.setData("bank_name", v)} />
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <FloatingField id="edit-account-name" label="Account name" helperText="Name on the account" value={editForm.data.account_name} onChange={(v) => editForm.setData("account_name", v)} />
                  <FloatingField id="edit-account-number" label="Account number" value={editForm.data.account_number} onChange={(v) => editForm.setData("account_number", v.replace(/[^0-9]/g, ""))} />
                </div>
              </div>
            </div>
            <FloatingTextarea id="edit-notes" label="Notes" value={editForm.data.notes} onChange={(v) => editForm.setData("notes", v)} />
            <FloatingFileInput
              key={editing.id}
              id="edit-document"
              label="Upload CV or certification"
              currentName={editing.document_original_name}
              currentUrl={editing.document_path ? route("admin.vendors.document", editing.id) : undefined}
              onChange={(file) => editForm.setData("document", file)}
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

VendorsIndex.layout = {
  breadcrumbs: [
    {
      title: 'Vendors',
      href: '/admin/vendors',
    },
  ],
};
