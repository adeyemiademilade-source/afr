import { useState } from "react";
import { createPortal } from "react-dom";
import { usePage, router } from "@inertiajs/react";
import { X, ArrowRight, Loader2, CheckCircle2 } from "lucide-react";

const BRAND = "#373461";

interface IntakeQuestion {
  key: string;
  label: string;
  type: "text" | "textarea" | "select";
  options?: string[];
}

interface QuoteService {
  id: number;
  name: string;
  price: number | null;
  intake_questions?: IntakeQuestion[];
}

interface QuoteRequestModalProps {
  services: QuoteService[];
  onClose: () => void;
}

/**
 * "Get custom quote" / "Request custom quote" on the Services
 * marketplace section of /packages opens this. Deliberately NOT the
 * order wizard (OrderModal/buildPackageSnapshot) — both the wizard and
 * Client\ServiceOrderController are single-item (one service_id per
 * submission), but this section lets someone select several services
 * at once, so there's no "one order" this could become. This posts a
 * lightweight lead instead (QuoteRequestController — see its doc
 * comment): the selection plus whatever the client filled in against
 * each selected service's own intake_questions, all in one go. Staff
 * review it and place the real per-service orders by hand — nothing
 * here provisions anything, which is also why, unlike OrderModal, this
 * has no submit-time sign-in gate: guests can submit a quote request
 * freely, same as the CAC/domain name-search tools.
 *
 * Each selected service's intake_questions are shown as its own small
 * section so the client can answer as many or as few as they want —
 * answers are optional here (a quote request with gaps in it is still
 * useful to staff; an order isn't).
 */
export default function QuoteRequestModal({ services, onClose }: QuoteRequestModalProps) {
  const { auth } = usePage().props as any;
  const authedUser = auth?.user ?? null;

  const [answers, setAnswers] = useState<Record<number, Record<string, string>>>({});
  const [name, setName] = useState(authedUser?.name ?? "");
  const [email, setEmail] = useState(authedUser?.email ?? "");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  function setAnswer(serviceId: number, key: string, value: string) {
    setAnswers((prev) => ({
      ...prev,
      [serviceId]: { ...prev[serviceId], [key]: value },
    }));
  }

  function submit() {
    setSubmitting(true);
    setErrors({});

    router.post(
      "/quote-requests",
      {
        services: services.map((s) => ({ service_id: s.id, answers: answers[s.id] ?? {} })),
        name: authedUser ? undefined : name,
        email: authedUser ? undefined : email,
        phone: phone || undefined,
        notes: notes || undefined,
      },
      {
        preserveScroll: true,
        onSuccess: () => setSubmitted(true),
        onError: (errs) => setErrors(errs as Record<string, string>),
        onFinish: () => setSubmitting(false),
      }
    );
  }

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4" onMouseDown={onClose}>
      <div className="absolute inset-0 bg-[#0A1F1C]/60 backdrop-blur-sm" />

      <div
        className="relative w-full max-w-lg rounded-3xl bg-white p-1 shadow-2xl"
        onMouseDown={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Request a custom quote"
      >
        <div className="overflow-y-auto p-6 max-h-[92vh]">
          <button
            onClick={onClose}
            aria-label="Close"
            className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full text-[#0A1F1C]/40 transition hover:bg-[#0A1F1C]/5 hover:text-[#0A1F1C]"
          >
            <X size={18} />
          </button>

          {submitted ? (
            <div className="pr-8">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl" style={{ background: BRAND + "18" }}>
                <CheckCircle2 size={22} style={{ color: BRAND }} />
              </span>
              <h3 className="mt-4 font-serif text-xl font-semibold text-[#0A1F1C] leading-snug">
                Request sent
              </h3>
              <p className="mt-2 text-[13.5px] leading-relaxed text-[#0A1F1C]/60">
                Thanks — we've received your request for {services.length} service{services.length > 1 ? "s" : ""}.
                Our team will be in touch within one business day with a tailored proposal.
              </p>
              <button
                onClick={onClose}
                className="mt-6 w-full rounded-2xl py-3 text-[14px] font-semibold text-white transition hover:opacity-90"
                style={{ background: BRAND }}
              >
                Close
              </button>
            </div>
          ) : (
            <div className="pt-2 pr-4">
              <p className="text-[11px] font-bold uppercase tracking-widest" style={{ color: BRAND }}>
                Custom quote
              </p>
              <h3 className="mt-1 font-serif text-xl font-semibold text-[#0A1F1C] leading-snug">
                {services.length} service{services.length > 1 ? "s" : ""} selected
              </h3>
              <p className="mt-1.5 text-[13px] leading-relaxed text-[#0A1F1C]/55">
                Tell us a bit about what you need for each one — every field below is optional. Our
                team will respond within one business day with a tailored proposal.
              </p>

              <div className="mt-5 space-y-5">
                {services.map((service) => (
                  <div key={service.id} className="rounded-2xl border border-[#0A1F1C]/10 p-4">
                    <p className="text-[13.5px] font-semibold text-[#0A1F1C]">{service.name}</p>

                    {(service.intake_questions ?? []).length > 0 && (
                      <div className="mt-3 space-y-3">
                        {(service.intake_questions ?? []).map((q) => (
                          <div key={q.key}>
                            <label className="mb-1 block text-[12px] font-medium text-[#0A1F1C]/60">{q.label}</label>
                            {q.type === "textarea" ? (
                              <textarea
                                rows={2}
                                value={answers[service.id]?.[q.key] ?? ""}
                                onChange={(e) => setAnswer(service.id, q.key, e.target.value)}
                                className="w-full rounded-xl border border-[#0A1F1C]/15 px-3 py-2 text-[13px] text-[#0A1F1C] outline-none focus:border-[#373461]"
                              />
                            ) : q.type === "select" ? (
                              <select
                                value={answers[service.id]?.[q.key] ?? ""}
                                onChange={(e) => setAnswer(service.id, q.key, e.target.value)}
                                className="w-full rounded-xl border border-[#0A1F1C]/15 px-3 py-2 text-[13px] text-[#0A1F1C] outline-none focus:border-[#373461]"
                              >
                                <option value="">Select…</option>
                                {(q.options ?? []).map((opt) => (
                                  <option key={opt} value={opt}>{opt}</option>
                                ))}
                              </select>
                            ) : (
                              <input
                                type="text"
                                value={answers[service.id]?.[q.key] ?? ""}
                                onChange={(e) => setAnswer(service.id, q.key, e.target.value)}
                                className="w-full rounded-xl border border-[#0A1F1C]/15 px-3 py-2 text-[13px] text-[#0A1F1C] outline-none focus:border-[#373461]"
                              />
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {!authedUser && (
                <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[12px] font-medium text-[#0A1F1C]/60">Your name</label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full rounded-xl border border-[#0A1F1C]/15 px-3 py-2 text-[13px] text-[#0A1F1C] outline-none focus:border-[#373461]"
                    />
                    {errors.name && <p className="mt-1 text-[11.5px] text-red-600">{errors.name}</p>}
                  </div>
                  <div>
                    <label className="mb-1 block text-[12px] font-medium text-[#0A1F1C]/60">Email</label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full rounded-xl border border-[#0A1F1C]/15 px-3 py-2 text-[13px] text-[#0A1F1C] outline-none focus:border-[#373461]"
                    />
                    {errors.email && <p className="mt-1 text-[11.5px] text-red-600">{errors.email}</p>}
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[12px] font-medium text-[#0A1F1C]/60">Phone (optional)</label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full rounded-xl border border-[#0A1F1C]/15 px-3 py-2 text-[13px] text-[#0A1F1C] outline-none focus:border-[#373461]"
                    />
                  </div>
                </div>
              )}

              <div className="mt-4">
                <label className="mb-1 block text-[12px] font-medium text-[#0A1F1C]/60">Anything else? (optional)</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full rounded-xl border border-[#0A1F1C]/15 px-3 py-2 text-[13px] text-[#0A1F1C] outline-none focus:border-[#373461]"
                />
              </div>

              {errors.services && <p className="mt-3 text-[12px] text-red-600">{errors.services}</p>}

              <button
                onClick={submit}
                disabled={submitting}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-[14px] font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
                style={{ background: BRAND }}
              >
                {submitting ? (
                  <>
                    <Loader2 size={16} className="animate-spin" /> Sending…
                  </>
                ) : (
                  <>
                    Request custom quote <ArrowRight size={15} />
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}