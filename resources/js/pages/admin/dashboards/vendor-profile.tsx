import { useState } from "react";
import { Head, Link, useForm } from "@inertiajs/react";
import { route } from "ziggy-js";

type Status = "pending" | "under_review" | "active" | "suspended" | "rejected";

type Step = { key: string; label: string; state: "done" | "current" | "todo" };
type ServiceTypeRow = { id: number; name: string; state: "requested" | "approved" | null };

type VendorProfile = {
  name: string;
  contact_name: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  registration_number: string | null;
  service_coverage: string | null;
  qualifications: string | null;
  category: string | null;
  service_type: string | null;
  bank_name: string | null;
  account_name: string | null;
  account_number: string | null;
  bank_details_updated_at: string | null;
  document_original_name: string | null;
  verification_status: Status;
  verification_notes: string | null;
  suspension_reason: string | null;
  profile_submitted_at: string | null;
  verified_at: string | null;
};

const STATUS_COPY: Record<Status, { label: string; color: string; blurb: string }> = {
  pending: {
    label: "Pending",
    color: "bg-[#C9A227]/10 text-[#8a6d16]",
    blurb: "We've received your registration and it's waiting to be picked up for review.",
  },
  under_review: {
    label: "Under review",
    color: "bg-[#C9A227]/10 text-[#8a6d16]",
    blurb: "We're verifying your documents and professional credentials.",
  },
  active: {
    label: "Active",
    color: "bg-[#373461]/10 text-[#373461]",
    blurb: "You're approved and eligible to receive service assignments.",
  },
  suspended: {
    label: "Suspended",
    color: "bg-[#B3401F]/10 text-[#B3401F]",
    blurb: "You're temporarily ineligible for new assignments while a concern is resolved. Jobs you already have are unaffected.",
  },
  rejected: {
    label: "Changes requested",
    color: "bg-[#B3401F]/10 text-[#B3401F]",
    blurb: "We asked for some changes before we can continue — see the note below, update your profile and resubmit.",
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
  steps,
  agreement,
  serviceTypes,
  documents,
  vendorCategories,
  vendorTypes,
}: {
  vendor: VendorProfile;
  steps: Step[];
  agreement: { can_accept: boolean; accepted_at: string | null; outdated: boolean };
  serviceTypes: ServiceTypeRow[];
  documents: { id: number; name: string; uploaded_at: string }[];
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
    registration_number: vendor.registration_number ?? "",
    service_coverage: vendor.service_coverage ?? "",
    qualifications: vendor.qualifications ?? "",
    expertise_edited: true,
    service_type_ids: serviceTypes.filter((t) => t.state !== null).map((t) => t.id),
    resubmit: false,
    category: vendor.category ?? "",
    service_type: vendor.service_type ?? "",
    bank_name: vendor.bank_name ?? "",
    account_name: vendor.account_name ?? "",
    account_number: vendor.account_number ?? "",
    document: null as File | null,
  });

  const status = STATUS_COPY[vendor.verification_status];

  function toggleType(t: ServiceTypeRow) {
    // Approved categories are admin's to change, not the vendor's.
    if (t.state === "approved") return;
    const ids = form.data.service_type_ids;
    form.setData("service_type_ids", ids.includes(t.id) ? ids.filter((x) => x !== t.id) : [...ids, t.id]);
  }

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
          details, registration number, qualifications, or uploading a new document sends it back for a fresh review.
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
          {vendor.verification_status === "active" && vendor.verified_at && (
            <>Active since {formatDate(vendor.verified_at)}</>
          )}
          {vendor.verification_status !== "active" && vendor.profile_submitted_at && (
            <>Last submitted {formatDate(vendor.profile_submitted_at)}</>
          )}
        </div>
      </div>

      {vendor.verification_status === "suspended" && vendor.suspension_reason && (
        <p className="-mt-3 mb-5 rounded-xl bg-[#B3401F]/5 px-4 py-2.5 text-[13px] text-[#B3401F]">
          Reason: {vendor.suspension_reason}
        </p>
      )}

      <ol className="mb-5 grid gap-2 sm:grid-cols-4">
        {steps.map((st, i) => (
          <li
            key={st.key}
            className={`rounded-xl border px-3 py-2 text-[12px] ${
              st.state === "done"
                ? "border-[#373461]/20 bg-[#373461]/5 text-[#373461]"
                : st.state === "current"
                  ? "border-[#C9A227]/40 bg-[#FBF3E1] text-[#8a6d16]"
                  : "border-[#0A1F1C]/8 bg-white text-[#0A1F1C]/40"
            }`}
          >
            <span className="font-semibold">{st.state === "done" ? "✓" : i + 1}</span> {st.label}
          </li>
        ))}
      </ol>

      {(agreement.can_accept && (!agreement.accepted_at || agreement.outdated)) && (
        <Link
          href={route("admin.vendor.agreement.show")}
          className="mb-5 block rounded-2xl bg-[#FBF3E1] px-4 py-3 text-[13px] font-medium text-[#8A6D1D] hover:brightness-95"
        >
          {agreement.outdated
            ? "The partnership agreement has been updated — review and accept it →"
            : vendor.verification_status === "active"
              ? "Please review and accept our partnership agreement →"
              : "Your documents are verified. Review and accept the partnership agreement to continue →"}
        </Link>
      )}
      {agreement.accepted_at && !agreement.outdated && (
        <p className="mb-5 text-[12px] text-[#0A1F1C]/45">
          Partnership agreement accepted {formatDate(agreement.accepted_at)}.{" "}
          <Link href={route("admin.vendor.agreement.show")} className="font-semibold text-[#373461] hover:underline">
            View
          </Link>
        </p>
      )}

      <form onSubmit={submit} className="max-w-2xl space-y-3 rounded-2xl border border-[#0A1F1C]/8 bg-white p-3.5 md:p-5">
        <FloatingField id="profile-name" label="Business name" required value={form.data.name} onChange={(v) => form.setData("name", v)} />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FloatingField id="profile-contact" label="Contact name" value={form.data.contact_name} onChange={(v) => form.setData("contact_name", v)} />
          <FloatingField id="profile-email" label="Email" type="email" value={form.data.email} onChange={(v) => form.setData("email", v)} />
          <FloatingField id="profile-phone" label="Mobile number" value={form.data.phone} onChange={(v) => form.setData("phone", v)} />
          <FloatingSelect id="profile-category" label="Category" placeholder="Select category…" options={vendorCategories ?? []} value={form.data.category} onChange={(v) => form.setData("category", v)} />
        </div>

        <FloatingField id="profile-address" label="Address" value={form.data.address} onChange={(v) => form.setData("address", v)} />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FloatingField id="profile-reg" label="Business registration number" value={form.data.registration_number} onChange={(v) => form.setData("registration_number", v)} />
          <FloatingField id="profile-coverage" label="Operating location / coverage" value={form.data.service_coverage} onChange={(v) => form.setData("service_coverage", v)} />
        </div>

        <div className="relative">
          <textarea
            id="profile-qualifications"
            rows={3}
            placeholder="Relevant qualifications or licences"
            value={form.data.qualifications}
            onChange={(e) => form.setData("qualifications", e.target.value)}
            className="w-full rounded-lg border border-[#0A1F1C]/12 bg-white px-3 py-2.5 text-[13.5px] text-[#0A1F1C] focus:border-[#373461] focus:outline-none focus:ring-1 focus:ring-[#373461]/20"
          />
        </div>

        <div>
          <div className="mb-1.5 text-[12.5px] font-semibold text-[#0A1F1C]">Areas of expertise</div>
          <div className="flex flex-wrap gap-2">
            {serviceTypes.map((t) => {
              const on = form.data.service_type_ids.includes(t.id);
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => toggleType(t)}
                  title={t.state === "approved" ? "Approved by DASformation" : t.state === "requested" ? "Requested — awaiting approval" : undefined}
                  className={`rounded-full border px-3 py-1 text-[12px] font-medium ${
                    t.state === "approved"
                      ? "border-[#373461] bg-[#373461] text-white"
                      : on
                        ? "border-[#C9A227] bg-[#FBF3E1] text-[#8a6d16]"
                        : "border-[#0A1F1C]/15 text-[#0A1F1C]/60 hover:border-[#373461]/50"
                  }`}
                >
                  {t.name}
                  {t.state === "approved" ? " ✓" : on ? " (requested)" : ""}
                </button>
              );
            })}
          </div>
          <p className="mt-1 text-[11.5px] text-[#0A1F1C]/40">Categories we have approved you for are locked; others are requests we confirm when mapping you.</p>
        </div>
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
          {documents.length > 0 && (
            <p className="mt-1 text-[11.5px] text-[#0A1F1C]/40">
              On file: {documents.map((d) => d.name).join(", ")}. Uploading adds to these.
            </p>
          )}
          {!fileName && !vendor.document_original_name && (
            <p className="mt-1 text-[11.5px] text-[#0A1F1C]/40">PDF, Word, or image, up to 10MB.</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            disabled={form.processing}
            className="rounded-lg bg-[#373461] px-3 py-1.5 text-[12.5px] font-semibold text-white md:px-4 md:py-2 md:text-[13.5px] disabled:opacity-50"
          >
            {form.processing ? "Saving…" : "Save profile"}
          </button>
          {vendor.verification_status === "rejected" && (
            <button
              type="button"
              disabled={form.processing}
              onClick={() => {
                form.transform((d) => ({ ...d, resubmit: true }));
                form.post(route("admin.vendor.profile.update"), { forceFormData: true, preserveScroll: true });
              }}
              className="rounded-lg border border-[#373461] px-3 py-1.5 text-[12.5px] font-semibold text-[#373461] md:px-4 md:py-2 md:text-[13.5px] disabled:opacity-50"
            >
              Resubmit for review
            </button>
          )}
        </div>
      </form>
    </>
  );
}

VendorProfile.layout = {
  breadcrumbs: [
    { title: "My profile", href: "/admin/my-profile" },
  ],
};
