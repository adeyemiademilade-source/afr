import { withDefaults } from "@/lib/section-content";
import { Head, usePage } from '@inertiajs/react';
import { Newspaper, Mail } from 'lucide-react';
import Header3 from '@/components/ui/header-3';
import CTAFooter from '@/components/ui/cta-footer';
import ScrollMeter from '@/components/ui/scroll-meter';

/**
 * Formation — Press & Media Page
 * Palette: #373461 · #0A1F1C · #F7F5F0
 *
 * Content comes from the pages module (Admin > Website Pages > Press &
 * Media) rather than being hardcoded here. The constants below are
 * fallback content only, used if this page hasn't been seeded/edited
 * yet (see PageContentSeeder::seedPress).
 */

type PressMention = { outlet: string; description?: string };
type PressRelease = { title: string; date?: string; excerpt?: string };

const DEFAULT_HERO = {
  eyebrow: 'Press',
  title: 'Press & Media',
  intro: 'Company news, press mentions, and the right contact for media enquiries about DAS Formation.',
};

const DEFAULT_MENTIONS: PressMention[] = [];
const DEFAULT_RELEASES: PressRelease[] = [];

const DEFAULT_MEDIA_CONTACT = {
  text: 'For interview requests, company information, or media assets, please reach our communications team directly.',
  email: 'press@dasformation.ng',
};

export default function PressPage() {
  const { sections } = usePage().props as any;

  const hero = sections?.hero?.title ? { ...DEFAULT_HERO, ...sections.hero } : DEFAULT_HERO;
  const LABELS = withDefaults({ featuredLabel: "As featured in", latestLabel: "Latest news" }, sections?.labels);
  const mentions: PressMention[] = sections?.press_mentions?.length
    ? sections.press_mentions
    : DEFAULT_MENTIONS;
  const releases: PressRelease[] = sections?.press_releases?.length
    ? sections.press_releases
    : DEFAULT_RELEASES;
  const mediaContact = sections?.media_contact?.email
    ? { ...DEFAULT_MEDIA_CONTACT, ...sections.media_contact }
    : DEFAULT_MEDIA_CONTACT;

  return (
    <>
      <Head title={hero.title}>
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
                {hero.eyebrow}
              </span>
            </div>
            <h1 className="text-[1.75rem] sm:text-5xl leading-[1.15] tracking-tight text-white font-bold sm:font-extralight">
              {hero.title}
            </h1>
            {hero.intro && (
              <p className="mt-3 sm:mt-6 text-[15px] sm:text-base leading-relaxed text-white/70">{hero.intro}</p>
            )}
          </div>
        </section>

        {/* ════════════════════════════════
            AS FEATURED IN
        ════════════════════════════════ */}
        {mentions.length > 0 && (
          <section className="bg-white py-12 sm:py-20">
            <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-10">
              <div className="flex items-center gap-2 mb-6">
                <span className="h-px w-8 bg-gray-300" />
                <span className="text-xs font-semibold uppercase tracking-widest text-gray-400">
                  {LABELS.featuredLabel}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
                {mentions.map((m) => (
                  <div
                    key={m.outlet}
                    className="rounded-2xl border border-[#0A1F1C]/10 bg-white p-5 shadow-xs"
                  >
                    <div className="flex items-center gap-2">
                      <Newspaper size={16} className="text-[#373461]" />
                      <p className="font-serif text-sm sm:text-base font-semibold text-[#0A1F1C]">
                        {m.outlet}
                      </p>
                    </div>
                    {m.description && (
                      <p className="mt-2 text-xs sm:text-sm leading-relaxed text-[#0A1F1C]/60">
                        {m.description}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* ════════════════════════════════
            PRESS RELEASES
        ════════════════════════════════ */}
        {releases.length > 0 && (
          <section className="bg-gray-50 py-12 sm:py-20">
            <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-10">
              <div className="flex items-center gap-2 mb-6">
                <span className="h-px w-8 bg-gray-300" />
                <span className="text-xs font-semibold uppercase tracking-widest text-gray-400">
                  {LABELS.latestLabel}
                </span>
              </div>
              <div className="space-y-4">
                {releases.map((r) => (
                  <div
                    key={r.title}
                    className="rounded-2xl border border-[#0A1F1C]/10 bg-white p-5 sm:p-6 shadow-xs"
                  >
                    {r.date && (
                      <p className="text-xs font-semibold uppercase tracking-widest text-[#373461]/60">
                        {r.date}
                      </p>
                    )}
                    <p className="mt-2 font-serif text-base sm:text-lg font-semibold text-[#0A1F1C]">
                      {r.title}
                    </p>
                    {r.excerpt && (
                      <p className="mt-2 text-sm sm:text-[15px] leading-relaxed text-[#0A1F1C]/60">
                        {r.excerpt}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* ════════════════════════════════
            MEDIA CONTACT
        ════════════════════════════════ */}
        <section className="bg-white py-12 sm:py-20">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-10 text-center">
            <h2 className="font-serif text-xl sm:text-2xl text-[#373461] font-bold sm:font-semibold">
              Media enquiries
            </h2>
            <p className="mt-3 text-sm sm:text-base leading-relaxed text-[#373461]/70 max-w-2xl mx-auto">
              {mediaContact.text}
            </p>
            <a
              href={`mailto:${mediaContact.email}`}
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#373461] px-6 py-3 text-xs sm:text-sm font-semibold text-white hover:bg-[#2a2850] transition-colors"
            >
              <Mail size={14} /> {mediaContact.email}
            </a>
          </div>
        </section>
      </div>

      <CTAFooter />
    </>
  );
}