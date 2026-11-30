import { Head, Link, useForm } from "@inertiajs/react";
import { route } from "ziggy-js";

type Props = {
  agreement: { version: string; clauses: { title: string; body: string }[] };
  vendor: {
    name: string;
    can_accept: boolean;
    accepted_at: string | null;
    accepted_version: string | null;
    is_current: boolean;
    verification_status: string;
  };
};

function formatDate(value: string | null) {
  if (!value) return null;
  return new Date(value).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

export default function VendorAgreement({ agreement, vendor }: Props) {
  const form = useForm({ accept: false });

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    form.post(route("admin.vendor.agreement.accept"));
  }

  return (
    <>
      <Head title="Partnership agreement" />

      <div className="mb-3 md:mb-4">
        <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">Partnership agreement</h1>
        <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
          Our service standards, commercial terms, confidentiality requirements and partnership terms.
        </p>
      </div>

      {vendor.is_current && (
        <div className="mb-4 rounded-2xl bg-[#373461]/10 p-4 text-[13px] text-[#373461]">
          You accepted this agreement on {formatDate(vendor.accepted_at)}.
        </div>
      )}
      {vendor.accepted_at && !vendor.is_current && (
        <div className="mb-4 rounded-2xl bg-[#FBF3E1] p-4 text-[13px] text-[#8A6D1D]">
          The agreement has been updated since you accepted it on {formatDate(vendor.accepted_at)}. Please review and accept the new version.
        </div>
      )}
      {!vendor.can_accept && (
        <div className="mb-4 rounded-2xl bg-[#FBF3E1] p-4 text-[13px] text-[#8A6D1D]">
          The agreement opens once we have verified your documents. You can read it below in the meantime.
        </div>
      )}

      <div className="max-w-3xl space-y-4 rounded-2xl border border-[#0A1F1C]/8 bg-white p-4 md:p-6">
        {agreement.clauses.map((c, i) => (
          <section key={i}>
            <h2 className="text-[14px] font-semibold text-[#0A1F1C]">
              {i + 1}. {c.title}
            </h2>
            <p className="mt-1 whitespace-pre-line text-[13.5px] leading-relaxed text-[#0A1F1C]/75">{c.body}</p>
          </section>
        ))}

        {vendor.can_accept && !vendor.is_current && (
          <form onSubmit={submit} className="border-t border-[#0A1F1C]/8 pt-4">
            <label className="flex items-start gap-2 text-[13px] text-[#0A1F1C]/80">
              <input
                type="checkbox"
                checked={form.data.accept}
                onChange={(e) => form.setData("accept", e.target.checked)}
                className="mt-0.5"
              />
              <span>
                I have read and accept the partnership agreement on behalf of {vendor.name}.
              </span>
            </label>
            {form.errors.accept && <p className="mt-1 text-[12px] text-[#B3401F]">{form.errors.accept}</p>}
            <button
              disabled={!form.data.accept || form.processing}
              className="mt-3 rounded-lg bg-[#373461] px-4 py-2 text-[13.5px] font-semibold text-white disabled:opacity-50"
            >
              {form.processing ? "Saving…" : "Accept agreement"}
            </button>
          </form>
        )}
      </div>

      <p className="mt-3 text-[11.5px] text-[#0A1F1C]/40">Version {agreement.version}</p>
      <div className="mt-2">
        <Link href={route("admin.vendor.profile.edit")} className="text-[13px] font-semibold text-[#373461] hover:underline">
          ← Back to my profile
        </Link>
      </div>
    </>
  );
}

VendorAgreement.layout = {
  breadcrumbs: [
    { title: "My profile", href: "/admin/my-profile" },
    { title: "Partnership agreement", href: "/admin/my-agreement" },
  ],
};
