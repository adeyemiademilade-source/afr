import { useState } from "react";
import { router } from "@inertiajs/react";
import { ChevronRight, ShieldCheck } from "lucide-react";

/**
 * The "Get business tips in your inbox" signup — originally inline in
 * cta-footer.jsx's newsletter card, pulled out so any other page can
 * mount the same form against the same endpoint
 * (NewsletterSubscriptionController::store(), see that file's doc
 * comment) without duplicating the markup or the submit handling.
 * Same shell/behaviour pattern as BookCallModal: a plain
 * `router.post`, no client-side email regex beyond the input's own
 * `type="email"` — the backend's `email` validation rule is the real
 * check, this just avoids an obviously-empty submit.
 *
 * `variant` picks which color story to render in — "dark" matches the
 * footer's glassy card on a dark background (the only place this is
 * used today); "light" is here for a future placement on a white/cream
 * section so this doesn't need a second component the first time that
 * comes up.
 */
interface NewsletterSubscribeFormProps {
  /** Text shown above the input. Defaults to the footer card's copy. */
  title?: string;
  subtitle?: string;
  /** Sent as `source` so admin can filter signups by where they came from. */
  source?: string;
  variant?: "dark" | "light";
  className?: string;
}

const VARIANT_STYLES = {
  dark: {
    title: "text-white",
    subtitle: "text-white/60",
    input:
      "border-white/15 bg-white/10 text-white placeholder:text-white/40 focus:border-white/40 focus:bg-white/15",
    button: "bg-white text-[#373461] hover:bg-white/90",
    success: "bg-white/15 text-white",
    successIcon: "text-[#D4A954]",
    footnote: "text-white/40",
  },
  light: {
    title: "text-[#0A1F1C]",
    subtitle: "text-[#0A1F1C]/55",
    input:
      "border-[#0A1F1C]/12 bg-white text-[#0A1F1C] placeholder:text-[#0A1F1C]/35 focus:border-[#373461]/40",
    button: "bg-[#373461] text-white hover:bg-[#2b2950]",
    success: "bg-[#373461]/8 text-[#0A1F1C]",
    successIcon: "text-[#373461]",
    footnote: "text-[#0A1F1C]/40",
  },
} as const;

export default function NewsletterSubscribeForm({
  title = "Get business tips in your inbox",
  subtitle = "CAC updates, compliance reminders, and Nigerian business guides — free, weekly.",
  source,
  variant = "dark",
  className = "",
}: NewsletterSubscribeFormProps) {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const style = VARIANT_STYLES[variant];

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!email.trim() || submitting) return;

    setSubmitting(true);
    setError(null);

    router.post(
      "/newsletter-subscribers",
      { email, source },
      {
        preserveScroll: true,
        onSuccess: () => setSubscribed(true),
        onError: (errs) => setError((errs as Record<string, string>).email ?? "Something went wrong — try again."),
        onFinish: () => setSubmitting(false),
      }
    );
  }

  return (
    <div className={className}>
      <p className={`font-serif text-lg font-semibold ${style.title}`}>{title}</p>
      <p className={`mt-1.5 text-xs sm:text-[13px] leading-normal ${style.subtitle}`}>{subtitle}</p>

      {subscribed ? (
        <div className={`mt-5 flex items-center gap-2.5 rounded-2xl px-4 py-3.5 ${style.success}`}>
          <ShieldCheck size={18} className={`shrink-0 ${style.successIcon}`} />
          <p className="text-xs sm:text-[14px] font-semibold">You're subscribed — welcome aboard.</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-5 space-y-3">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="yourname@company.com"
            required
            className={`w-full rounded-xl border px-4 py-3 text-sm outline-none transition ${style.input}`}
          />
          {error && <p className="text-xs font-medium text-red-400">{error}</p>}
          <button
            type="submit"
            disabled={submitting}
            className={`flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold transition active:scale-98 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer ${style.button}`}
          >
            <span>{submitting ? "Subscribing…" : "Subscribe — it's free"}</span>
            {!submitting && <ChevronRight size={15} />}
          </button>
        </form>
      )}

      <p className={`mt-3 text-[11px] ${style.footnote}`}>No spam. Unsubscribe at any time.</p>
    </div>
  );
}
