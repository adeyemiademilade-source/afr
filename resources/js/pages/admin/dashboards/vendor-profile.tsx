import { useState } from "react";
import { Head, useForm } from "@inertiajs/react";
import { route } from "ziggy-js";

type VendorProfile = {
  name: string;
  contact_name: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  category: string | null;
  service_type: string | null;
  bank_name: string | null;
  account_name: string | null;
  account_number: string | null;
  bank_details_updated_at: string | null;
  document_original_name: string | null;
  verification_status: "pending" | "verified" | "rejected";
  verification_notes: string | null;
  profile_submitted_at: string | null;
  verified_at: string | null;
};

const STATUS_COPY: Record<VendorProfile["verification_status"], { label: string; color: string; blurb: string }> = {
  pending: {
    label: "Pending review",
    color: "bg-[#C9A227]/10 text-[#8a6d16]",
    blurb: "Your profile is waiting on admin review. You'll be assignable to jobs once it's verified.",
  },
  verified: {
    label: "Verified",
    color: "bg-[#373461]/10 text-[#373461]",
    blurb: "Your profile is verified — you're eligible to be assigned jobs.",
  },
  rejected: {
    label: "Changes requested",
    color: "bg-[#B3401F]/10 text-[#B3401F]",
    blurb: "Admin asked for some changes before your profile can be verified — see the note below.",
  },
};

function formatDate(value: string | null) {
  if (!value) return null;
  return new Date(value).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

// Floating-label input — same pattern used on the admin Vendors page,
// duplicated locally rather than shared since each admin page keeps its
// own copy in this codebase.
function FloatingSelect({
  id,
  label,
  value,
  onChange,
  options,
  placeholder,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: string[];
  placeholder?: string;
}) {
  return (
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
  );
}

function FloatingField({
  id,
  label,
  type = "text",
  value,
  onChange,
  required = false,
}: {
  id: string;
  label: string;
  type?: string;
  value: string;
  onChange: (v: string) => void;
  required?: boolean;
}) {
  return (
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
  );
}

export default function VendorProfile({
  vendor,
  vendorCategories,
  vendorTypes,
}: {
  vendor: VendorProfile;
  vendorCategories: string[];
  vendorTypes: string[];
}) {
  const [fileName, setFileName] = useState<string | null>(null);

  const form = useForm({
    name: vendor.name ?? "",
    contact_name: vendor.contact_name ?? "",
    email: vendor.email ?? "",
    phone: vendor.phone ?? "",
    address: vendor.address ?? "",
    category: vendor.category ?? "",
    service_type: vendor.service_type ?? "",
    bank_name: vendor.bank_name ?? "",
    account_name: vendor.account_name ?? "",
    account_number: vendor.account_number ?? "",
    document: null as File | null,
  });

  const status = STATUS_COPY[vendor.verification_status];

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    form.post(route("admin.vendor.profile.update"), { forceFormData: true, preserveScroll: true });
  }

  return (
    <>
      <Head title="My Profile" />

      <div className="mb-3 md:mb-4">
        <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">My Profile</h1>
        <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
          Keep your business details up to date — admin reviews this before assigning work. Changing your contact
          name, email, phone, address, or CV/certification sends it back for a fresh review.
        </p>
      </div>

      <div className={`mb-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#0A1F1C]/8 p-4 ${status.color}`}>
        <div>
          <div className="text-[13.5px] font-semibold">{status.label}</div>
          <div className="text-[12.5px] opacity-80">{status.blurb}</div>
          {vendor.verification_status === "rejected" && vendor.verification_notes && (
            <p className="mt-2 text-[13px] font-medium">"{vendor.verification_notes}"</p>
          )}
        </div>
        <div className="text-right text-[11.5px] opacity-70">
          {vendor.verification_status === "verified" && vendor.verified_at && (
            <>Verified {formatDate(vendor.verified_at)}</>
          )}
          {vendor.verification_status !== "verified" && vendor.profile_submitted_at && (
            <>Last submitted {formatDate(vendor.profile_submitted_at)}</>
          )}
        </div>
      </div>

      <form onSubmit={submit} className="max-w-2xl space-y-3 rounded-2xl border border-[#0A1F1C]/8 bg-white p-3.5 md:p-5">
        <FloatingField id="profile-name" label="Business name" required value={form.data.name} onChange={(v) => form.setData("name", v)} />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FloatingField id="profile-contact" label="Contact name" value={form.data.contact_name} onChange={(v) => form.setData("contact_name", v)} />
          <FloatingField id="profile-email" label="Email" type="email" value={form.data.email} onChange={(v) => form.setData("email", v)} />
          <FloatingField id="profile-phone" label="Mobile number" value={form.data.phone} onChange={(v) => form.setData("phone", v)} />
          <FloatingSelect id="profile-category" label="Category" placeholder="Select category…" options={vendorCategories ?? []} value={form.data.category} onChange={(v) => form.setData("category", v)} />
        </div>

        <FloatingField id="profile-address" label="Address" value={form.data.address} onChange={(v) => form.setData("address", v)} />
        <FloatingSelect id="profile-service-type" label="Service type" placeholder="Select service type…" options={vendorTypes ?? []} value={form.data.service_type} onChange={(v) => form.setData("service_type", v)} />

        {/* Payout details — where we send payment once an invoice is
            approved. Kept in its own block so it reads as a distinct
            section of the form rather than another contact field. */}
        <div className="rounded-xl border border-[#0A1F1C]/10 bg-[#0A1F1C]/[0.02] p-3">
          <div className="mb-1 text-[12.5px] font-semibold text-[#0A1F1C]">Account details</div>
          <p className="mb-3 text-[11.5px] text-[#0A1F1C]/50">
            Where your payments are sent. Only the admin team can see these.
          </p>

          <div className="space-y-3">
            <FloatingField id="profile-bank-name" label="Bank name" value={form.data.bank_name} onChange={(v) => form.setData("bank_name", v)} />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FloatingField id="profile-account-name" label="Account name" value={form.data.account_name} onChange={(v) => form.setData("account_name", v)} />
              <div>
                <FloatingField
                  id="profile-account-number"
                  label="Account number"
                  value={form.data.account_number}
                  // Strip anything that isn't a digit as they type — the
                  // server rejects non-digits anyway (NUBANs are stored
                  // as a string only so a leading zero survives).
                  onChange={(v) => form.setData("account_number", v.replace(/[^0-9]/g, ""))}
                />
                {form.errors.account_number && (
                  <p className="mt-1 text-[11.5px] text-[#B3401F]">{form.errors.account_number}</p>
                )}
              </div>
            </div>
          </div>

          {vendor.bank_details_updated_at && (
            <p className="mt-2 text-[11.5px] text-[#0A1F1C]/40">
              Last updated {formatDate(vendor.bank_details_updated_at)}.
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="profile-document"
            className="flex cursor-pointer items-center justify-between rounded-lg border border-dashed border-[#0A1F1C]/20 bg-[#0A1F1C]/[0.02] px-3 py-2.5 text-[13px] hover:border-[#373461]/40"
          >
            <span className="text-[#0A1F1C]/60">{fileName ?? "Upload CV or certification"}</span>
            <span className="text-[11.5px] font-semibold text-[#373461]">{fileName ? "Change" : "Upload"}</span>
          </label>
          <input
            id="profile-document"
            type="file"
            accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0] ?? null;
              setFileName(file?.name ?? null);
              form.setData("document", file);
            }}
          />
          {!fileName && vendor.document_original_name && (
            <p className="mt-1 text-[11.5px] text-[#0A1F1C]/40">
              Current file: {vendor.document_original_name} · choose a new file to replace it.
            </p>
          )}
          {!fileName && !vendor.document_original_name && (
            <p className="mt-1 text-[11.5px] text-[#0A1F1C]/40">PDF, Word, or image, up to 10MB.</p>
          )}
        </div>

        <button
          disabled={form.processing}
          className="rounded-lg bg-[#373461] px-3 py-1.5 text-[12.5px] font-semibold text-white md:px-4 md:py-2 md:text-[13.5px] disabled:opacity-50"
        >
          {form.processing ? "Saving…" : "Save profile"}
        </button>
      </form>
    </>
  );
}

VendorProfile.layout = {
  breadcrumbs: [
    { title: "My profile", href: "/admin/my-profile" },
  ],
};
