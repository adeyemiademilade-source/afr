import { useState } from "react";
import { Head, useForm } from "@inertiajs/react";
import { route } from "ziggy-js";

type AdvisorProfile = {
  title: string | null;
  department: string | null;
  location: string | null;
  bio: string | null;
  photo_url: string | null;
  photo_from_account?: boolean;
  document_original_name: string | null;
  verification_status: "pending" | "verified" | "rejected";
  verification_notes: string | null;
  profile_submitted_at: string | null;
  verified_at: string | null;
};

const STATUS_COPY: Record<AdvisorProfile["verification_status"], { label: string; color: string; blurb: string }> = {
  pending: {
    label: "Pending review",
    color: "bg-[#C9A227]/10 text-[#8a6d16]",
    blurb: "Your profile is waiting on admin review.",
  },
  verified: {
    label: "Verified",
    color: "bg-[#373461]/10 text-[#373461]",
    blurb: "Your profile is verified.",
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

// Floating-label input — same pattern used on the admin Vendors/Advisors
// pages, duplicated locally rather than shared since each admin page
// keeps its own copy in this codebase.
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

function FloatingSelect({
  id,
  label,
  value,
  onChange,
  options,
  placeholder,
  required = false,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: string[];
  placeholder?: string;
  required?: boolean;
}) {
  return (
    <div className="relative">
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
      <label htmlFor={id} className="pointer-events-none absolute left-3 top-2 text-[11px] font-medium text-[#373461]/70">
        {label}
      </label>
    </div>
  );
}

function FloatingTextarea({
  id,
  label,
  value,
  onChange,
  rows = 4,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  rows?: number;
}) {
  return (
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
        className="pointer-events-none absolute left-3 top-2 text-[11px] font-medium text-[#0A1F1C]/40 transition-all duration-150 peer-placeholder-shown:top-2 peer-placeholder-shown:text-[13.5px] peer-placeholder-shown:text-[#0A1F1C]/35 peer-focus:top-2 peer-focus:text-[11px] peer-focus:text-[#373461]"
      >
        {label}
      </label>
    </div>
  );
}

type AccountDefaults = Partial<Record<"title" | "location", string>>;

const SYNC_LABEL: Record<keyof AccountDefaults, string> = {
  location: "location",
  title: "title",
};

function AdvisorProfileForm({
  advisor,
  account = {},
  jobTitles,
  departments,
}: {
  advisor: AdvisorProfile;
  account?: AccountDefaults;
  jobTitles: string[];
  departments: string[];
}) {
  const [photoPreviewError, setPhotoPreviewError] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);

  // Blank fields start pre-filled from the advisor's account (Settings >
  // Profile); anything they've already saved here wins. Nothing is saved
  // until they press Save.
  const prefilled = (Object.keys(account) as (keyof AccountDefaults)[]).filter(
    (k) => !(advisor[k] ?? "").toString().trim() && account[k]
  );

  const form = useForm({
    title: advisor.title || account.title || "",
    department: advisor.department ?? "",
    location: advisor.location || account.location || "",
    bio: advisor.bio ?? "",
    photo_url: advisor.photo_url ?? "",
    document: null as File | null,
  });

  // Fields where the account has a value that differs from what's in the form.
  const outOfSync = (Object.keys(account) as (keyof AccountDefaults)[]).filter(
    (k) => account[k] && form.data[k] !== account[k]
  );

  function syncFromAccount() {
    outOfSync.forEach((k) => form.setData(k, account[k] as string));
  }

  const status = STATUS_COPY[advisor.verification_status];

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    form.post(route("admin.advisor.profile.update"), { forceFormData: true, preserveScroll: true });
  }

  return (
    <>
      <Head title="My Profile" />

      <div className="mb-3 md:mb-4">
        <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">My Profile</h1>
        <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
          Keep your profile up to date — admin reviews this before assigning you clients or engagements.
          Changing your title, department, location, bio, photo, or CV/certification sends it back for a fresh review.
        </p>
      </div>

      <div className={`mb-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#0A1F1C]/8 p-4 ${status.color}`}>
        <div>
          <div className="text-[13.5px] font-semibold">{status.label}</div>
          <div className="text-[12.5px] opacity-80">{status.blurb}</div>
          {advisor.verification_status === "rejected" && advisor.verification_notes && (
            <p className="mt-2 text-[13px] font-medium">"{advisor.verification_notes}"</p>
          )}
        </div>
        <div className="text-right text-[11.5px] opacity-70">
          {advisor.verification_status === "verified" && advisor.verified_at && (
            <>Verified {formatDate(advisor.verified_at)}</>
          )}
          {advisor.verification_status !== "verified" && advisor.profile_submitted_at && (
            <>Last submitted {formatDate(advisor.profile_submitted_at)}</>
          )}
        </div>
      </div>

      {(prefilled.length > 0 || outOfSync.length > 0) && (
        <div className="mb-3 flex max-w-2xl flex-col gap-2 rounded-2xl border border-[#373461]/15 bg-[#373461]/[0.04] p-3.5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[12.5px] leading-snug text-[#0A1F1C]/70">
            {prefilled.length > 0 && (
              <>
                We filled in your {prefilled.map((k) => SYNC_LABEL[k]).join(", ")} from your account settings. Review
                and press Save to submit.{" "}
              </>
            )}
            {outOfSync.length > 0 && prefilled.length === 0 && (
              <>Your account settings have a different {outOfSync.map((k) => SYNC_LABEL[k]).join(", ")}.</>
            )}
          </p>
          {outOfSync.length > 0 && (
            <button
              type="button"
              onClick={syncFromAccount}
              className="shrink-0 rounded-lg border border-[#373461]/25 bg-white px-3 py-1.5 text-[12.5px] font-semibold text-[#373461] transition hover:bg-[#373461] hover:text-white"
            >
              Sync from account
            </button>
          )}
        </div>
      )}

      <form onSubmit={submit} className="max-w-2xl space-y-3 rounded-2xl border border-[#0A1F1C]/8 bg-white p-3.5 md:p-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FloatingSelect id="profile-title" label="Title" required placeholder="Select title…" options={jobTitles ?? []} value={form.data.title} onChange={(v) => form.setData("title", v)} />
          <FloatingSelect id="profile-department" label="Department" placeholder="Select department…" options={departments ?? []} value={form.data.department} onChange={(v) => form.setData("department", v)} />
        </div>

        <FloatingField id="profile-location" label="Location" value={form.data.location} onChange={(v) => form.setData("location", v)} />
        <FloatingTextarea id="profile-bio" label="Bio" value={form.data.bio} onChange={(v) => form.setData("bio", v)} />

        <div>
          {advisor.photo_from_account ? (
            <div className="flex items-center gap-3 rounded-lg border border-[#0A1F1C]/12 bg-[#0A1F1C]/[0.02] p-3">
              {advisor.photo_url && !photoPreviewError ? (
                <img
                  src={advisor.photo_url}
                  alt="Profile photo"
                  onError={() => setPhotoPreviewError(true)}
                  className="h-14 w-14 shrink-0 rounded-full border border-[#0A1F1C]/10 object-cover"
                />
              ) : null}
              <div className="min-w-0 text-[12.5px] leading-snug text-[#0A1F1C]/60">
                <div className="font-semibold text-[#0A1F1C]">Profile photo</div>
                Follows your account photo automatically. To change it, update your photo in{" "}
                <a href="/settings/profile" className="font-semibold text-[#373461] hover:underline">
                  Settings &rsaquo; Profile
                </a>
                .
              </div>
            </div>
          ) : (
            <FloatingField
              id="profile-photo-url"
              label="Photo URL"
              value={form.data.photo_url}
              onChange={(v) => { setPhotoPreviewError(false); form.setData("photo_url", v); }}
            />
          )}
          {!advisor.photo_from_account && form.data.photo_url && !photoPreviewError && (
            <img
              src={form.data.photo_url}
              alt="Profile preview"
              onError={() => setPhotoPreviewError(true)}
              className="mt-2 h-16 w-16 rounded-full border border-[#0A1F1C]/10 object-cover"
            />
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
          {form.errors.document && <p className="mt-1 text-[11.5px] text-[#B3401F]">{form.errors.document}</p>}
          {!fileName && advisor.document_original_name && (
            <p className="mt-1 text-[11.5px] text-[#0A1F1C]/40">
              Current file: {advisor.document_original_name} · choose a new file to replace it.
            </p>
          )}
          {!fileName && !advisor.document_original_name && (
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

export default function AdvisorProfilePage(props: {
  advisor: AdvisorProfile | null;
  account?: AccountDefaults;
  jobTitles: string[];
  departments: string[];
}) {
  if (!props.advisor) {
    return (
      <>
        <Head title="My Profile" />
        <div className="max-w-2xl rounded-2xl border border-[#C9A227]/30 bg-[#FBF3E1] p-4 md:p-5">
          <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">Your advisor account is being set up</h1>
          <p className="mt-1 text-[12.5px] leading-snug text-[#0A1F1C]/60 md:text-[13px]">
            Admin hasn't finished adding you as an advisor yet. Once they do, you'll be able to complete your
            profile here — title, location, bio, photo and your CV or certification. Check back shortly.
          </p>
        </div>
      </>
    );
  }

  return <AdvisorProfileForm {...props} advisor={props.advisor} />;
}

AdvisorProfilePage.layout = {
  breadcrumbs: [
    { title: "My profile", href: "/admin/my-advisor-profile" },
  ],
};
