import { Head, router, useForm } from "@inertiajs/react";
import { FormEvent, useMemo, useState } from "react";
import { route } from "ziggy-js";

// Assumption: no client-portal layout was shared, so this page doesn't
// wrap itself in one — add `ClientLayout` the same way it's used
// elsewhere in the portal.

interface CatalogItem {
  id: number;
  name: string;
  description?: string | null;
  price: number;
  // CONFIRMED asymmetric, not a bug: Package.service_type is a plain
  // string column; Service has no such column (dropped in migration
  // 2026_07_16_023428) and instead exposes a serviceType relation,
  // which Laravel serializes under the same snake_case key "service_type"
  // as an {id, name} object. Nothing in this file currently reads
  // service_type on a *service* item — only on packages, via
  // `recommended` below — so this union is documentation more than
  // a live code path today.
  service_type?: string | { id: number; name: string } | null;
}

interface Preselect {
  track: "package" | "service" | null;
  package_id: number | null;
  service_id: number | null;
}

interface EngagementOption {
  id: number;
  reference: string;
}

interface NewOrderProps {
  packages: CatalogItem[];
  services: CatalogItem[];
  engagements: EngagementOption[];
  preselect: Preselect;
}

type Track = "package" | "service";
// REMOVED "documents" step — see file header. The wizard now ends at
// review/submit; document upload happens on the engagement's own Show
// page after redirect, using the real DocumentUploader + portal.documents.store
// pipeline, which this step never actually connected to.
type StepKey = "intro" | "questions" | "catalog" | "review";

const PROGRESS: { key: StepKey; label: string }[] = [
  { key: "intro", label: "What you need" },
  { key: "catalog", label: "Choose one" },
  { key: "review", label: "Review" },
];

export default function New({ packages, services, engagements, preselect }: NewOrderProps) {
  const [track, setTrack] = useState<Track | null>(preselect.track);
  const [step, setStep] = useState<StepKey>(
    preselect.package_id || preselect.service_id ? "review" : preselect.track ? "catalog" : "intro"
  );
  const [businessType, setBusinessType] = useState<string>("");
  const [selectedId, setSelectedId] = useState<number | null>(preselect.package_id ?? preselect.service_id ?? null);

  const form = useForm({
    notes: "",
    engagement_id: "",
  });

  const catalog = track === "package" ? packages : services;
  const selected = useMemo(() => catalog.find((c) => c.id === selectedId) ?? null, [catalog, selectedId]);

  const recommended = useMemo(() => {
    if (track !== "package" || !businessType) return null;
    return packages.find((p) => `${(p.service_type as string) ?? ""} ${p.name}`.toLowerCase().includes(businessType)) ?? null;
  }, [track, businessType, packages]);

  const progressIndex = PROGRESS.findIndex((p) => p.key === step || (p.key === "catalog" && step === "questions"));

  function chooseTrack(t: Track) {
    setTrack(t);
    setSelectedId(null);
    setStep(t === "package" ? "questions" : "catalog");
  }

  function chooseItem(id: number) {
    setSelectedId(id);
    setStep("review");
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!track || !selected) return;

    // No FormData/file handling needed anymore — this only ever posts
    // package_id/service_id + notes + optional engagement_id, matching
    // exactly what Client\EngagementController::store() / ServiceOrderController::store()
    // actually validate.
    const payload: Record<string, string | number> = { notes: form.data.notes };
    if (track === "package") {
      payload.package_id = selected.id;
    } else {
      payload.service_id = selected.id;
      if (form.data.engagement_id) payload.engagement_id = form.data.engagement_id;
    }

    const endpoint = track === "package" ? route("portal.business-registration.store") : route("portal.services.store");

    router.post(endpoint, payload);
  }

  return (
    <>
      <Head title="New Order" />

      <div className="mx-auto max-w-2xl">
        {/* Step indicator */}
        <div className="mb-6 flex items-center gap-2">
          {PROGRESS.map((p, i) => (
            <div key={p.key} className="flex flex-1 items-center gap-2">
              <div
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold ${
                  i <= progressIndex ? "bg-[#0F3D2E] text-white" : "bg-[#0A1F1C]/8 text-[#0A1F1C]/40"
                }`}
              >
                {i + 1}
              </div>
              <span className={`text-[12.5px] font-medium ${i <= progressIndex ? "text-[#0A1F1C]" : "text-[#0A1F1C]/40"}`}>
                {p.label}
              </span>
              {i < PROGRESS.length - 1 && <div className="mx-1 h-px flex-1 bg-[#0A1F1C]/8" />}
            </div>
          ))}
        </div>

        <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-6">
          {/* Step: intro — what do you need */}
          {step === "intro" && (
            <div>
              <h1 className="mb-1 text-[16px] font-semibold">What are you looking to do?</h1>
              <p className="mb-5 text-[13px] text-[#0A1F1C]/50">This decides which questions we ask next.</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <button
                  onClick={() => chooseTrack("package")}
                  className="rounded-2xl border border-[#0A1F1C]/10 p-4 text-left hover:border-[#0F3D2E]"
                >
                  <div className="text-[14.5px] font-semibold">Register a business</div>
                  <p className="mt-1 text-[13px] text-[#0A1F1C]/50">
                    Business name, limited company, or incorporated trustees — a full CAC registration package.
                  </p>
                </button>
                <button
                  onClick={() => chooseTrack("service")}
                  className="rounded-2xl border border-[#0A1F1C]/10 p-4 text-left hover:border-[#0F3D2E]"
                >
                  <div className="text-[14.5px] font-semibold">Order a specific service</div>
                  <p className="mt-1 text-[13px] text-[#0A1F1C]/50">
                    A single service on its own — no full registration package involved.
                  </p>
                </button>
              </div>
            </div>
          )}

          {/* Step: questions — package track only */}
          {step === "questions" && (
            <div>
              <h1 className="mb-1 text-[16px] font-semibold">A couple of quick questions</h1>
              <p className="mb-5 text-[13px] text-[#0A1F1C]/50">
                We'll use this to point you at the right package — you can still pick any package on the next screen.
              </p>
              <div className="mb-5">
                <div className="mb-2 text-[13px] font-medium text-[#0A1F1C]/70">What are you registering?</div>
                <div className="grid gap-2 sm:grid-cols-3">
                  {[
                    { key: "business name", label: "Business name" },
                    { key: "limited", label: "Limited company" },
                    { key: "ngo", label: "NGO / incorporated trustees" },
                  ].map((opt) => (
                    <button
                      key={opt.key}
                      onClick={() => setBusinessType(opt.key)}
                      className={`rounded-xl border px-3 py-2 text-[13px] font-medium ${
                        businessType === opt.key ? "border-[#0F3D2E] bg-[#0F3D2E]/5" : "border-[#0A1F1C]/10"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex justify-between">
                <button onClick={() => setStep("intro")} className="text-[13px] font-semibold text-[#0A1F1C]/50 hover:text-[#0A1F1C]">
                  ← Back
                </button>
                <button
                  disabled={!businessType}
                  onClick={() => setStep("catalog")}
                  className="rounded-lg bg-[#0F3D2E] px-4 py-2 text-[13px] font-semibold text-white disabled:opacity-40"
                >
                  Continue
                </button>
              </div>
            </div>
          )}

          {/* Step: catalog — pick a package or service */}
          {step === "catalog" && (
            <div>
              <h1 className="mb-1 text-[16px] font-semibold">
                {track === "package" ? "Choose your package" : "Choose a service"}
              </h1>
              {recommended && (
                <p className="mb-4 text-[13px] text-[#0A1F1C]/50">
                  Based on your answer, <span className="font-semibold text-[#0A1F1C]">{recommended.name}</span> looks
                  like a good fit — but any package below works.
                </p>
              )}
              <div className="grid gap-3">
                {catalog.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => chooseItem(item.id)}
                    className={`flex items-center justify-between rounded-2xl border p-4 text-left ${
                      recommended?.id === item.id ? "border-[#0F3D2E]" : "border-[#0A1F1C]/10"
                    }`}
                  >
                    <div>
                      <div className="text-[14.5px] font-semibold">
                        {item.name}
                        {recommended?.id === item.id && (
                          <span className="ml-2 rounded-full bg-[#0F3D2E]/10 px-2 py-0.5 text-[11px] font-semibold text-[#0F3D2E]">
                            Recommended
                          </span>
                        )}
                      </div>
                      {item.description && <p className="mt-1 text-[13px] text-[#0A1F1C]/50">{item.description}</p>}
                    </div>
                    <div className="text-[14px] font-semibold">₦{Number(item.price).toLocaleString()}</div>
                  </button>
                ))}
              </div>
              <button
                onClick={() => setStep(track === "package" ? "questions" : "intro")}
                className="mt-4 text-[13px] font-semibold text-[#0A1F1C]/50 hover:text-[#0A1F1C]"
              >
                ← Back
              </button>
            </div>
          )}

          {/* Step: review, notes, submit */}
          {step === "review" && selected && (
            <form onSubmit={submit}>
              <h1 className="mb-5 text-[16px] font-semibold">Review your order</h1>

              <div className="mb-5 rounded-xl border border-[#0A1F1C]/8 p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-[14.5px] font-semibold">{selected.name}</div>
                    <div className="text-[12.5px] text-[#0A1F1C]/50">
                      {track === "package" ? "Business registration package" : "Service"}
                    </div>
                  </div>
                  <div className="text-[15px] font-semibold">₦{Number(selected.price).toLocaleString()}</div>
                </div>
                {/* Documents are no longer collected here — the client
                    is taken straight to their order page after
                    submitting, where they can upload what's needed. */}
                <p className="mt-3 border-t border-[#0A1F1C]/8 pt-3 text-[12.5px] text-[#0A1F1C]/60">
                  You'll upload supporting documents on the next page, once your order is created.
                </p>
              </div>

              <div className="mb-5">
                <label className="mb-1 block text-[13px] font-medium text-[#0A1F1C]/70">
                  Anything we should know before we start? (optional)
                </label>
                <textarea
                  value={form.data.notes}
                  onChange={(e) => form.setData("notes", e.target.value)}
                  rows={3}
                  className="w-full rounded-lg border border-[#0A1F1C]/12 px-3 py-2 text-[13.5px] outline-none focus:border-[#0F3D2E]"
                />
              </div>

              {track === "service" && engagements.length > 0 && (
                <div className="mb-5">
                  <label className="mb-1 block text-[13px] font-medium text-[#0A1F1C]/70">
                    Attach to an in-progress registration (optional)
                  </label>
                  <select
                    value={form.data.engagement_id}
                    onChange={(e) => form.setData("engagement_id", e.target.value)}
                    className="w-full rounded-lg border border-[#0A1F1C]/12 px-3 py-2 text-[13.5px] outline-none focus:border-[#0F3D2E]"
                  >
                    <option value="">No — standalone order</option>
                    {engagements.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.reference}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex justify-between">
                <button type="button" onClick={() => setStep("catalog")} className="text-[13px] font-semibold text-[#0A1F1C]/50 hover:text-[#0A1F1C]">
                  ← Back
                </button>
                <button
                  type="submit"
                  disabled={form.processing}
                  className="rounded-lg bg-[#0F3D2E] px-5 py-2 text-[13.5px] font-semibold text-white disabled:opacity-50"
                >
                  {form.processing ? "Submitting…" : "Submit & continue"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </>
  );
}