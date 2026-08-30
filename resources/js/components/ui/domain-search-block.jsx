import { useState } from "react";
import { Link, usePage } from "@inertiajs/react";
import { register, login } from "@/routes";
import { Globe2, CheckCircle2, ArrowRight } from "lucide-react";
import DomainSearchField from "@/components/client/domain-search-field";

/**
 * Sits right after <BrandingSection /> on the welcome page — a website
 * needs a domain, so this reads as a continuation of that section rather
 * than a distinct one (same dark palette as BrandingSection's cards).
 *
 * DomainNameSearchController::store() is public (mirrors cac-name-search
 * — see routes/web.php), so guests get the same live DomainSearchField a
 * logged-in client does; only the "claim it" step is gated. A logged-in
 * client's result is discarded on purpose — this block has no order to
 * attach it to. A client who finds one they like takes it from here into
 * New Order, which re-runs its own check anyway (see New.tsx /
 * ServiceOrderController::verifyDomainSearch()). A guest instead sees a
 * CTA to create an account once they've found an available domain.
 */
export default function DomainSearchBlock() {
  const { auth } = usePage().props;
  const isClient = auth?.user?.role === "client";
  const [guestResult, setGuestResult] = useState(null);

  return (
    <section className="relative overflow-hidden bg-[#0A1F1C] py-16 lg:py-20">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-0 top-0 h-[400px] w-[400px] opacity-[0.05]"
        style={{ background: "radial-gradient(circle at 70% 30%, #D4A954 0%, transparent 60%)" }}
      />

      <div className="relative z-10 mx-auto max-w-3xl px-6 text-center lg:px-10">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/8 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-[#D4A954]">
          <Globe2 size={12} />
          Domain Availability
        </span>
        <h2 className="mt-4 font-serif text-3xl font-semibold text-white sm:text-4xl">
          Find the perfect domain for your brand
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-[15px] leading-relaxed text-white/55">
          Check availability instantly, then register it as part of your website package.
        </p>

        <div className="mx-auto mt-8 max-w-lg rounded-2xl border border-white/10 bg-white/5 p-5 text-left">
          {isClient ? (
            <DomainSearchField resetKey="welcome-domain-search" onChange={() => {}} />
          ) : (
            <div>
              <DomainSearchField resetKey="welcome-domain-search-guest" onChange={setGuestResult} />

              {guestResult?.available ? (
                <div className="mt-3 flex items-start gap-2 rounded-xl border border-[#D4A954]/25 bg-[#D4A954]/10 p-3">
                  <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-[#D4A954]" />
                  <div className="text-[12.5px] text-white/70">
                    <span className="font-medium text-white">{guestResult.domain}</span> is available.
                    Create a free account to register it as part of your website package.
                    <div className="mt-2 flex items-center gap-3">
                      <Link
                        href={register()}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4A954] px-3.5 py-2 text-[12.5px] font-semibold text-[#0A1F1C] transition hover:bg-[#c69a44]"
                      >
                        Create account
                        <ArrowRight size={13} />
                      </Link>
                      <Link href={login()} className="text-[12px] text-white/50 underline hover:text-white/70">
                        Already have one? Log in
                      </Link>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="mt-2 text-[12px] text-white/35">
                  Free to check — create an account when you're ready to register it.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
