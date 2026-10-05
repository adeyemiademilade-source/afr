import { Head, usePage } from '@inertiajs/react';
import Header3 from '@/components/ui/header-3';
import CTAFooter from '@/components/ui/cta-footer';
import ScrollMeter from '@/components/ui/scroll-meter';

/**
 * Formation — Privacy Policy Page
 * Palette: #373461 · #0A1F1C · #F7F5F0
 *
 * Content comes from the pages module (Admin > Website Pages > Privacy
 * Policy) rather than being hardcoded here — see `meta` and `body`
 * below. The constants are fallback content only, used if this page
 * hasn't been seeded/edited yet (see PageContentSeeder::seedPrivacyPolicy).
 */

type LegalSection = {
  heading: string;
  paragraphs?: string[];
  list?: string[];
  paragraphs_after?: string[];
};

const DEFAULT_META = {
  eyebrow: 'Legal',
  title: 'Privacy Policy',
  effective_date: '',
  intro:
    'This Privacy Policy explains how DAS Formation collects, uses, shares, and protects your personal data when you use our website and platform.',
};

const DEFAULT_BODY: LegalSection[] = [
  {
    heading: '1. Introduction',
    paragraphs: [
      'This page has not been configured yet. Add its content from Admin > Website Pages > Privacy Policy.',
    ],
  },
];

export default function PrivacyPolicyPage() {
  const { sections } = usePage().props as any;

  const meta = sections?.meta?.title ? { ...DEFAULT_META, ...sections.meta } : DEFAULT_META;
  const body: LegalSection[] = sections?.body?.length ? sections.body : DEFAULT_BODY;

  return (
    <>
      <Head title={meta.title}>
        <link rel="preconnect" href="https://fonts.bunny.net" />
        <link
          href="https://fonts.bunny.net/css?family=instrument-sans:400,500,600"
          rel="stylesheet"
        />
      </Head>
      <div className="font-sans antialiased bg-white overflow-x-hidden">
        <ScrollMeter containerRef={null} />
        <Header3 />

        {/* ════════════════════════════════
            HERO
        ════════════════════════════════ */}
        <section className="relative overflow-hidden -mt-12 bg-gradient-to-l from-[#262448] to-[#1c1a36] -skew-y-3 py-12 sm:py-16">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-24 -top-24 h-[420px] w-[420px] rounded-full opacity-[0.08]"
            style={{
              background:
                'radial-gradient(circle, transparent 0%, transparent 55%, #34325d 56%, #34325d 58%, transparent 59%)',
            }}
          />

          <div className="relative z-10 mx-auto max-w-4xl px-4 sm:px-6 py-16 sm:py-20 lg:px-10 skew-y-3">
            <div className="flex items-center gap-2 mb-4">
              <span className="h-px w-8 bg-white/20" />
              <span className="text-xs font-semibold uppercase tracking-widest text-white/50">
                {meta.eyebrow}
              </span>
            </div>
            <h1 className="font-extralight text-3xl sm:text-5xl leading-[1.15] tracking-tight text-white">
              {meta.title}
            </h1>
            {meta.effective_date && (
              <p className="mt-4 text-sm text-white/50">Last updated: {meta.effective_date}</p>
            )}
            {meta.intro && (
              <p className="mt-4 sm:mt-6 text-base leading-relaxed text-white/70">{meta.intro}</p>
            )}
          </div>
        </section>

        {/* ════════════════════════════════
            BODY
        ════════════════════════════════ */}
        <section className="bg-white py-12 sm:py-20">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-10 space-y-10 sm:space-y-12">
            {body.map((item) => (
              <div key={item.heading}>
                <h2 className="font-serif text-lg sm:text-xl font-semibold text-[#0A1F1C]">
                  {item.heading}
                </h2>
                {(item.paragraphs ?? []).map((p, i) => (
                  <p key={i} className="mt-3 text-sm sm:text-[15px] leading-relaxed text-[#0A1F1C]/70">
                    {p}
                  </p>
                ))}
                {(item.list?.length ?? 0) > 0 && (
                  <ul className="mt-3 space-y-2 pl-5 list-disc marker:text-[#0A1F1C]/30">
                    {item.list!.map((li, i) => (
                      <li key={i} className="text-sm sm:text-[15px] leading-relaxed text-[#0A1F1C]/70">
                        {li}
                      </li>
                    ))}
                  </ul>
                )}
                {(item.paragraphs_after ?? []).map((p, i) => (
                  <p key={i} className="mt-3 text-sm sm:text-[15px] leading-relaxed text-[#0A1F1C]/70">
                    {p}
                  </p>
                ))}
              </div>
            ))}
          </div>
        </section>
      </div>

      <CTAFooter />
    </>
  );
}
