import { useState } from "react";
import { Head, Link, useForm } from "@inertiajs/react";
import { route } from "ziggy-js";
import MultiSelect from "@/components/ui/multi-select";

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

type Agreement = { can_accept: boolean; accepted_at: string | null; outdated: boolean };

function formatDate(value: string | null) {
  if (!value) return null;
  return new Date(value).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

// Plain labelled input — the label sits above the box so it is always readable.
function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-[12.5px] font-medium text-[#0A1F1C]/75">{label}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-[11.5px] text-[#0A1F1C]/45">{hint}</span>}
      {error && <span className="mt-1 block text-[11.5px] text-[#B3401F]">{error}</span>}
    </label>
  );
}

const inputClass =
  "w-full rounded-lg border border-[#0A1F1C]/15 bg-white px-3 py-2.5 text-[13.5px] text-[#0A1F1C] focus:border-[#373461] focus:outline-none focus:ring-1 focus:ring-[#373461]/20";

const primaryBtn =
  "rounded-lg bg-[#373461] px-4 py-2 text-[13px] font-semibold text-white transition hover:bg-[#2a2850] disabled:opacity-50";
const ghostBtn =
  "rounded-lg border border-[#0A1F1C]/15 bg-white px-4 py-2 text-[13px] font-semibold text-[#0A1F1C]/70 hover:bg-[#0A1F1C]/[0.03]";

/**
 * Who has to act on a step, so the badge says "Your turn" only when it really
 * is the vendor's: registration and the agreement are theirs; verification
 * and activation are done by DASformation.
 */
const VENDOR_STEPS = new Set(["registration", "agreement"]);

function Badge({ step, changesRequested }: { step: Step; changesRequested: boolean }) {
  let text = "Later";
  let cls = "bg-[#0A1F1C]/6 text-[#0A1F1C]/45";

  if (step.key === "registration" && changesRequested) {
    text = "Changes needed";
    cls = "bg-[#B3401F]/10 text-[#B3401F]";
  } else if (step.state === "done") {
    text = "Done";
    cls = "bg-[#0B6E4F]/10 text-[#0B6E4F]";
  } else if (step.state === "current") {
    if (VENDOR_STEPS.has(step.key)) {
      text = "Your turn";
      cls = "bg-[#C9A227]/15 text-[#8a6d16]";
    } else {
      text = "We're on it";
      cls = "bg-[#373461]/10 text-[#373461]";
    }
  }

  return <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${cls}`}>{text}</span>;
}

function StepCard({
  n,
  step,
  title,
  blurb,
  changesRequested = false,
  children,
}: {
  n: number;
  step: Step;
  title: string;
  blurb: string;
  changesRequested?: boolean;
  children?: React.ReactNode;
}) {
  const done = step.state === "done" && !changesRequested;
  const active = step.state === "current" || changesRequested;

  return (
    <section
      className={`rounded-2xl border bg-white p-4 md:p-5 ${
        active ? "border-[#C9A227]/50 shadow-[0_2px_12px_rgba(201,162,39,0.12)]" : "border-[#0A1F1C]/8"
      }`}
    >
      <div className="flex items-start gap-3">
        <span
          className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[12px] font-bold ${
            done ? "bg-[#0B6E4F] text-white" : active ? "bg-[#C9A227] text-white" : "bg-[#0A1F1C]/10 text-[#0A1F1C]/50"
          }`}
        >
          {done ? "✓" : n}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[14.5px] font-semibold text-[#0A1F1C]">{title}</h2>
            <Badge step={step} changesRequested={changesRequested} />
          </div>
          <p className="mt-0.5 text-[12.5px] leading-snug text-[#0A1F1C]/55">{blurb}</p>
          {children && <div className="mt-4">{children}</div>}
        </div>
      </div>
    </section>
  );
}

export default function VendorProfile({
  vendor,
  steps,
  agreement,
  serviceTypes,
  documents,
}: {
  vendor: VendorProfile;
  steps: Step[];
  agreement: Agreement;
  serviceTypes: ServiceTypeRow[];
  documents: { id: number; name: string; uploaded_at: string }[];
}) {
  const [fileName, setFileName] = useState<string | null>(null);
  const [editingDetails, setEditingDetails] = useState(false);
  const [editingBank, setEditingBank] = useState(false);

  // Every save sends the whole form. The server decides whether a change
  // re-opens verification by comparing each field with what is stored, so a
  // field left out would count as "changed" — keep one form, many sections.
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
    bank_name: vendor.bank_name ?? "",
    account_name: vendor.account_name ?? "",
    account_number: vendor.account_number ?? "",
    document: null as File | null,
  });

  const stepBy = (key: string) => steps.find((s) => s.key === key) as Step;
  const registration = stepBy("registration");
  const screening = stepBy("screening");
  const agree = stepBy("agreement");
  const activation = stepBy("activation");

  const status = vendor.verification_status;
  const changesRequested = status === "rejected";
  const suspended = status === "suspended";
  const hasBank = !!(vendor.bank_name && vendor.account_number);
  const maskedAccount = vendor.account_number ? "•••• " + vendor.account_number.slice(-4) : "";

  // Details are open for editing while it's the vendor's turn, or when they ask.
  const detailsOpen = registration.state === "current" || changesRequested || editingDetails;
  const bankOpen = !hasBank || editingBank;

  const errors = form.errors as Record<string, string | undefined>;
  const selectedExpertise = serviceTypes.filter((t) => t.state !== null || form.data.service_type_ids.includes(t.id));

  function save(opts: { resubmit?: boolean; done?: () => void } = {}) {
    form.transform((d) => ({ ...d, resubmit: !!opts.resubmit }));
    form.post(route("admin.vendor.profile.update"), {
      forceFormData: true,
      preserveScroll: true,
      onSuccess: () => {
        setFileName(null);
        form.setData("document", null);
        opts.done?.();
      },
    });
  }

  // One plain sentence on what happens next.
  const nextStep = suspended
    ? `You're suspended from new assignments${vendor.suspension_reason ? `: ${vendor.suspension_reason}` : "."}`
    : changesRequested
      ? "We need a few changes. Update your details in step 1 and send them back."
      : registration.state === "current"
        ? "Start with step 1 — fill in your details."
        : screening.state === "current"
          ? "Nothing to do right now. We're checking your documents and will email you."
          : agree.state === "current"
            ? "Your documents are verified. Please read and accept the partnership agreement (step 3)."
            : activation.state === "current"
              ? "Almost there — we're setting up your account."
              : "You're all set. You can receive client work.";

  return (
    <>
      <Head title="My Profile" />

      <div className="mb-4 md:mb-5">
        <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">Get started as a vendor</h1>
        <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
          Four short steps and you can start receiving work.
        </p>
      </div>

      {/* Where you are + what to do next */}
      <div
        className={`mb-5 rounded-2xl px-4 py-3 text-[13px] ${
          suspended || changesRequested ? "bg-[#B3401F]/8 text-[#B3401F]" : "bg-[#373461]/6 text-[#373461]"
        }`}
      >
        <div className="text-[11px] font-semibold uppercase tracking-wide opacity-70">What happens next</div>
        <div className="mt-0.5 font-medium">{nextStep}</div>
        {changesRequested && vendor.verification_notes && (
          <p className="mt-1.5 text-[12.5px] font-normal opacity-90">Note from us: “{vendor.verification_notes}”</p>
        )}
        {status === "active" && vendor.verified_at && (
          <p className="mt-0.5 text-[12px] font-normal opacity-70">Active since {formatDate(vendor.verified_at)}.</p>
        )}
      </div>

      <div className="max-w-2xl space-y-3">
        {/* ------------------------------------------------ Step 1 */}
        <StepCard
          n={1}
          step={registration}
          changesRequested={changesRequested}
          title="Your details"
          blurb="Who you are, what you do, and the documents that back it up."
        >
          {detailsOpen ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                save({ done: () => setEditingDetails(false) });
              }}
              className="space-y-4"
            >
              <Field label="Business or professional name" error={errors.name}>
                <input className={inputClass} value={form.data.name} onChange={(e) => form.setData("name", e.target.value)} required />
              </Field>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Contact person" error={errors.contact_name}>
                  <input className={inputClass} value={form.data.contact_name} onChange={(e) => form.setData("contact_name", e.target.value)} />
                </Field>
                <Field label="Phone number" error={errors.phone}>
                  <input className={inputClass} value={form.data.phone} onChange={(e) => form.setData("phone", e.target.value)} />
                </Field>
                <Field label="Email address" error={errors.email}>
                  <input type="email" className={inputClass} value={form.data.email} onChange={(e) => form.setData("email", e.target.value)} />
                </Field>
                <Field label="Registration number" hint="Optional — if your business is registered." error={errors.registration_number}>
                  <input className={inputClass} value={form.data.registration_number} onChange={(e) => form.setData("registration_number", e.target.value)} />
                </Field>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Address" error={errors.address}>
                  <input className={inputClass} value={form.data.address} onChange={(e) => form.setData("address", e.target.value)} />
                </Field>
                <Field label="Where you work" hint="e.g. Lagos, or nationwide (remote)." error={errors.service_coverage}>
                  <input className={inputClass} value={form.data.service_coverage} onChange={(e) => form.setData("service_coverage", e.target.value)} />
                </Field>
              </div>

              <div>
                <span className="mb-1 block text-[12.5px] font-medium text-[#0A1F1C]/75">Area(s) of expertise</span>
                <MultiSelect
                  options={serviceTypes.map((t) => ({
                    id: t.id,
                    label: t.name,
                    locked: t.state === "approved",
                    note: t.state === "approved" ? "Approved" : t.state === "requested" ? "Requested" : undefined,
                  }))}
                  value={form.data.service_type_ids}
                  onChange={(ids) => form.setData("service_type_ids", ids)}
                  placeholder="Select the services you provide…"
                  searchPlaceholder="Search services…"
                  invalid={!!errors.service_type_ids}
                />
                <span className="mt-1 block text-[11.5px] text-[#0A1F1C]/45">
                  Services we've approved you for are locked. The others are requests we confirm for you.
                </span>
                {errors.service_type_ids && <span className="mt-1 block text-[11.5px] text-[#B3401F]">{errors.service_type_ids}</span>}
              </div>

              <Field label="Qualifications or licences" hint="Professional bodies, licence numbers, years of experience." error={errors.qualifications}>
                <textarea rows={3} className={inputClass} value={form.data.qualifications} onChange={(e) => form.setData("qualifications", e.target.value)} />
              </Field>

              <div>
                <span className="mb-1 block text-[12.5px] font-medium text-[#0A1F1C]/75">Supporting documents</span>
                <label
                  htmlFor="profile-document"
                  className="flex cursor-pointer items-center justify-between rounded-lg border border-dashed border-[#0A1F1C]/25 bg-[#0A1F1C]/[0.02] px-3 py-2.5 text-[13px] hover:border-[#373461]/50"
                >
                  <span className="truncate text-[#0A1F1C]/60">{fileName ?? "Add a CV, certificate or licence"}</span>
                  <span className="ml-3 shrink-0 text-[12px] font-semibold text-[#373461]">{fileName ? "Change" : "Choose file"}</span>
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
                <span className="mt-1 block text-[11.5px] text-[#0A1F1C]/45">
                  PDF, Word or image, up to 10MB.
                  {documents.length > 0 && <> On file: {documents.map((d) => d.name).join(", ")}. A new file is added to these.</>}
                </span>
                {errors.document && <span className="mt-1 block text-[11.5px] text-[#B3401F]">{errors.document}</span>}
              </div>

              {status === "active" && (
                <p className="rounded-lg bg-[#FBF3E1] px-3 py-2 text-[12px] text-[#8A6D1D]">
                  Changing your contact details, registration number, qualifications or documents sends your profile back for a quick review.
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2">
                {changesRequested ? (
                  <button type="button" disabled={form.processing} onClick={() => save({ resubmit: true })} className={primaryBtn}>
                    {form.processing ? "Sending…" : "Send for review"}
                  </button>
                ) : (
                  <button disabled={form.processing} className={primaryBtn}>
                    {form.processing ? "Saving…" : registration.state === "current" ? "Save and continue" : "Save changes"}
                  </button>
                )}
                {editingDetails && registration.state !== "current" && (
                  <button type="button" onClick={() => setEditingDetails(false)} className={ghostBtn}>
                    Cancel
                  </button>
                )}
              </div>
            </form>
          ) : (
            <div className="space-y-2 text-[13px] text-[#0A1F1C]/75">
              <p>
                <span className="font-semibold text-[#0A1F1C]">{vendor.name}</span>
                {vendor.email && <> · {vendor.email}</>}
                {vendor.phone && <> · {vendor.phone}</>}
              </p>
              {selectedExpertise.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {selectedExpertise.map((t) => (
                    <span key={t.id} className="rounded-full bg-[#373461]/10 px-2.5 py-0.5 text-[11.5px] font-medium text-[#373461]">
                      {t.name}
                      {t.state === "approved" ? " ✓" : ""}
                    </span>
                  ))}
                </div>
              )}
              <button type="button" onClick={() => setEditingDetails(true)} className="text-[12.5px] font-semibold text-[#373461] hover:underline">
                Edit details
              </button>
            </div>
          )}
        </StepCard>

        {/* ------------------------------------------------ Step 2 */}
        <StepCard
          n={2}
          step={screening}
          title="We verify you"
          blurb="We check your documents, licences and experience. There's nothing for you to do here."
        >
          {screening.state === "done" ? (
            <p className="text-[13px] text-[#0A1F1C]/65">Your documents were verified.</p>
          ) : screening.state === "current" ? (
            <p className="text-[13px] text-[#0A1F1C]/65">
              We're looking at what you sent. We'll email you as soon as it's done — usually within a few working days.
            </p>
          ) : null}
        </StepCard>

        {/* ------------------------------------------------ Step 3 */}
        <StepCard
          n={3}
          step={agree}
          title="Accept the partnership agreement"
          blurb="Our service standards and terms. Read them once and accept."
        >
          {agreement.can_accept ? (
            <div className="flex flex-wrap items-center gap-3 text-[13px]">
              {agreement.accepted_at && !agreement.outdated ? (
                <>
                  <span className="text-[#0A1F1C]/65">Accepted on {formatDate(agreement.accepted_at)}.</span>
                  <Link href={route("admin.vendor.agreement.show")} className="font-semibold text-[#373461] hover:underline">
                    View agreement
                  </Link>
                </>
              ) : (
                <>
                  {agreement.outdated && <span className="text-[#8A6D1D]">The agreement has been updated.</span>}
                  <Link href={route("admin.vendor.agreement.show")} className={primaryBtn}>
                    Read and accept
                  </Link>
                </>
              )}
            </div>
          ) : (
            <p className="text-[13px] text-[#0A1F1C]/45">This opens once your documents are verified.</p>
          )}
        </StepCard>

        {/* ------------------------------------------------ Step 4 */}
        <StepCard
          n={4}
          step={activation}
          title="Get paid"
          blurb="Tell us where to send your payments. We activate your account once the steps above are done."
        >
          {bankOpen ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                save({ done: () => setEditingBank(false) });
              }}
              className="space-y-4"
            >
              <Field label="Bank name" error={errors.bank_name}>
                <input className={inputClass} value={form.data.bank_name} onChange={(e) => form.setData("bank_name", e.target.value)} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Account name" error={errors.account_name}>
                  <input className={inputClass} value={form.data.account_name} onChange={(e) => form.setData("account_name", e.target.value)} />
                </Field>
                <Field label="Account number" hint="Digits only." error={errors.account_number}>
                  <input
                    inputMode="numeric"
                    className={inputClass}
                    value={form.data.account_number}
                    // Digits only as they type — the server rejects anything else.
                    onChange={(e) => form.setData("account_number", e.target.value.replace(/[^0-9]/g, ""))}
                  />
                </Field>
              </div>
              <p className="text-[11.5px] text-[#0A1F1C]/45">Only the DASformation team can see these. Saving them doesn't affect your verification.</p>
              <div className="flex flex-wrap items-center gap-2">
                <button disabled={form.processing} className={primaryBtn}>
                  {form.processing ? "Saving…" : "Save payment details"}
                </button>
                {editingBank && (
                  <button type="button" onClick={() => setEditingBank(false)} className={ghostBtn}>
                    Cancel
                  </button>
                )}
              </div>
            </form>
          ) : (
            <div className="space-y-1 text-[13px] text-[#0A1F1C]/75">
              <p>
                {vendor.bank_name} · {vendor.account_name} · {maskedAccount}
              </p>
              <button type="button" onClick={() => setEditingBank(true)} className="text-[12.5px] font-semibold text-[#373461] hover:underline">
                Change payment details
              </button>
            </div>
          )}
        </StepCard>
      </div>
    </>
  );
}

VendorProfile.layout = {
  breadcrumbs: [
    { title: "My profile", href: "/admin/my-profile" },
  ],
};
