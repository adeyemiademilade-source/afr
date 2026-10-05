import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Cookie, X } from "lucide-react";

const BRAND = "#373461";
const STORAGE_KEY = "formation-cookie-consent";

/**
 * First-visit cookie notice — a fixed bottom banner shown once per
 * browser until the visitor accepts or declines, then not shown again
 * (the choice is remembered in localStorage, not cookies, so the
 * banner itself doesn't need consent to appear). Mounted once in
 * FormationHeader (header-3.jsx), which every public marketing page
 * renders, so this doesn't need adding to each page individually.
 * Links to /cookie-policy for the detail — see
 * PageContentSeeder::seedCookiePolicy().
 *
 * This only records and remembers the visitor's choice; it doesn't
 * currently gate any analytics/marketing script behind that choice
 * (nothing on this site is conditionally loaded today). If that
 * changes, read STORAGE_KEY's stored `choice` before initializing
 * anything non-essential.
 *
 * SSR-safe: `visible` starts false so the server (and the first
 * client render, before hydration) renders nothing; the localStorage
 * check only runs in the effect below, after mount.
 */
export default function CookieConsentBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      if (!stored) setVisible(true);
    } catch {
      // localStorage unavailable (e.g. private browsing) — still show
      // the notice, just don't try to persist the choice afterwards.
      setVisible(true);
    }
  }, []);

  function respond(choice: "accepted" | "declined") {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ choice, at: new Date().toISOString() })
      );
    } catch {
      // Ignore — worst case the banner reappears next visit.
    }
    setVisible(false);
  }

  if (!visible) return null;

  return createPortal(
    <div
      role="dialog"
      aria-label="Cookie notice"
      // z-[60]: above the guest chat widget (z-50, fixed bottom-5
      // right-5) — on mobile both sit in the same bottom-right corner,
      // and at the widget's higher z-index it was painting on top of
      // this banner's buttons. Raising the banner above it means the
      // banner takes priority until the visitor responds; the chat
      // bubble reappears once this is dismissed.
      // inset-x-0, no horizontal padding here: the banner itself now
      // stretches full-bleed edge to edge; the inner div below carries
      // the site's normal content container instead, so what's
      // actually visible lines up with the header/page content width
      // rather than floating as a narrower centered card.
      className="fixed inset-x-0 bottom-0 z-[60]"
    >
      <div className="w-full border-t border-[#0A1F1C]/10 bg-white shadow-2xl shadow-[#0A1F1C]/10">
        {/* `relative` here gives the mobile-only close button (below) a
            positioning context so it can sit in the actual top-right
            corner of the banner, instead of just being the last item
            inline in the button row (which is where it was rendering
            before, not "top right" of the card at all). */}
        <div className="relative mx-auto flex max-w-7xl flex-col gap-4 px-4 py-5 sm:flex-row sm:items-center sm:px-6 sm:py-6 lg:px-8">
          <button
            type="button"
            onClick={() => respond("declined")}
            aria-label="Dismiss"
            className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full text-[#0A1F1C]/35 transition hover:bg-[#0A1F1C]/5 hover:text-[#0A1F1C] sm:hidden"
          >
            <X size={16} />
          </button>

          <span
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
            style={{ background: BRAND + "12" }}
          >
            <Cookie size={19} style={{ color: BRAND }} />
          </span>

          {/* pr-8 on mobile only: clears space for the absolutely
              positioned close button above so the text doesn't run
              underneath it; not needed at sm+ where that button is
              hidden. */}
          <p className="flex-1 pr-8 text-[13px] leading-relaxed text-[#0A1F1C]/70 sm:pr-0 sm:text-sm">
            We use cookies to keep you signed in, remember your preferences, and understand how our
            platform is used. See our{" "}
            <a href="/cookie-policy" className="font-semibold underline underline-offset-2 hover:no-underline" style={{ color: BRAND }}>
              Cookie Policy
            </a>{" "}
            for details.
          </p>

          <div className="flex shrink-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => respond("declined")}
              className="rounded-full border border-[#0A1F1C]/15 px-4 py-2 text-[13px] font-semibold text-[#0A1F1C]/60 transition hover:bg-[#0A1F1C]/5 cursor-pointer"
            >
              Decline
            </button>
            <button
              type="button"
              onClick={() => respond("accepted")}
              className="rounded-full px-4 py-2 text-[13px] font-semibold text-white transition hover:opacity-90 cursor-pointer"
              style={{ background: BRAND }}
            >
              Accept
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}