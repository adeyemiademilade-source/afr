import { useState } from "react";
import { createPortal } from "react-dom";
import { usePage, router } from "@inertiajs/react";
import { X, ArrowRight, Loader2, CheckCircle2, Phone } from "lucide-react";

const BRAND = "#373461";

const TOPICS = [
  "Business registration",
  "Compliance & filings",
  "Branding & marketing",
  "Virtual address",
  "Something else",
];

interface BookCallModalProps {
  onClose: () => void;
  /** Optional accent color, so the CTA that opened this can keep its own palette. */
  accent?: string;
}

/**
 * "Book a call" / "Speak to an advisor" — opened from every matching
 * CTA across the marketing site (business-registration, services
 * sidebar, packages, contacts, blog, document-templates, and the
 * guest-chat widget's header banner). Mirrors QuoteRequestModal's
 * shell (same portal, same guest-vs-authed field gating, same
 * lightweight-lead posture: nothing is scheduled yet, staff pick a
 * time and assign an advisor afterwards — see
 * Admin\CallBookingController::assign()). Deliberately asks for a
 * *preferred* date/time only, not a live calendar booking — there's
 * no availability system behind this yet, so promising an exact slot
 * here would be misleading.
 */
export default function BookCallModal({ onClose, accent = BRAND }: BookCallModalProps) {
  const { auth } = usePage().props as any;
  const authedUser = auth?.user ?? null;

  const [name, setName] = useState(authedUser?.name ?? "");
  const [email, setEmail] = useState(authedUser?.email ?? "");
  const [phone, setPhone] = useState("");
  const [preferredDate, setPreferredDate] = useState("");
  const [preferredTime, setPreferredTime] = useState("");
  const [topic, setTopic] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  function submit() {
    setSubmitting(true);
    setErrors({});

    router.post(
      "/call-bookings",
      {
        name: authedUser ? undefined : name,
        email: authedUser ? undefined : email,
        phone: phone || undefined,
        preferred_date: preferredDate || undefined,
        preferred_time: preferredTime || undefined,
        topic: topic || undefined,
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

  const today = new Date().toISOString().slice(0, 10);

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4" onMouseDown={onClose}>
      <div className="absolute inset-0 bg-[#0A1F1C]/60 backdrop-blur-sm" />

      <div
        className="relative w-full max-w-lg rounded-3xl bg-white p-1 shadow-2xl"
        onMouseDown={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Book a call with an advisor"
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
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl" style={{ background: accent + "18" }}>
                <CheckCircle2 size={22} style={{ color: accent }} />
              </span>
              <h3 className="mt-4 font-serif text-xl font-semibold text-[#0A1F1C] leading-snug">
                Request sent
              </h3>
              <p className="mt-2 text-[13.5px] leading-relaxed text-[#0A1F1C]/60">
                Thanks — we've received your request. An advisor will confirm a time with you shortly, usually
                within one business day.
              </p>
              <button
                onClick={onClose}
                className="mt-6 w-full rounded-2xl py-3 text-[14px] font-semibold text-white transition hover:opacity-90"
                style={{ background: accent }}
              >
                Close
              </button>
            </div>
          ) : (
            <div className="pt-2 pr-4">
              <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest" style={{ color: accent }}>
                <Phone size={12} /> Book a call
              </p>
              <h3 className="mt-1 font-serif text-xl font-semibold text-[#0A1F1C] leading-snug">
                Speak to an advisor — free
              </h3>
              <p className="mt-1.5 text-[13px] leading-relaxed text-[#0A1F1C]/55">
                Tell us a little about what you need and when suits you. No commitment, no sales pressure — our
                team will confirm a time within one business day.
              </p>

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

              {authedUser && (
                <div className="mt-5">
                  <label className="mb-1 block text-[12px] font-medium text-[#0A1F1C]/60">Phone (optional)</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full rounded-xl border border-[#0A1F1C]/15 px-3 py-2 text-[13px] text-[#0A1F1C] outline-none focus:border-[#373461]"
                  />
                </div>
              )}

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[12px] font-medium text-[#0A1F1C]/60">Preferred date (optional)</label>
                  <input
                    type="date"
                    min={today}
                    value={preferredDate}
                    onChange={(e) => setPreferredDate(e.target.value)}
                    className="w-full rounded-xl border border-[#0A1F1C]/15 px-3 py-2 text-[13px] text-[#0A1F1C] outline-none focus:border-[#373461]"
                  />
                  {errors.preferred_date && <p className="mt-1 text-[11.5px] text-red-600">{errors.preferred_date}</p>}
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-medium text-[#0A1F1C]/60">Preferred time (optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. Mornings, 2pm"
                    value={preferredTime}
                    onChange={(e) => setPreferredTime(e.target.value)}
                    className="w-full rounded-xl border border-[#0A1F1C]/15 px-3 py-2 text-[13px] text-[#0A1F1C] outline-none focus:border-[#373461]"
                  />
                </div>
              </div>

              <div className="mt-4">
                <label className="mb-1 block text-[12px] font-medium text-[#0A1F1C]/60">What's this about? (optional)</label>
                <select
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="w-full rounded-xl border border-[#0A1F1C]/15 px-3 py-2 text-[13px] text-[#0A1F1C] outline-none focus:border-[#373461]"
                >
                  <option value="">Select…</option>
                  {TOPICS.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>

              <div className="mt-4">
                <label className="mb-1 block text-[12px] font-medium text-[#0A1F1C]/60">Anything else? (optional)</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full rounded-xl border border-[#0A1F1C]/15 px-3 py-2 text-[13px] text-[#0A1F1C] outline-none focus:border-[#373461]"
                />
              </div>

              <button
                onClick={submit}
                disabled={submitting}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-[14px] font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
                style={{ background: accent }}
              >
                {submitting ? (
                  <>
                    <Loader2 size={16} className="animate-spin" /> Sending…
                  </>
                ) : (
                  <>
                    Request a call <ArrowRight size={15} />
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