import { withDefaults } from "@/lib/section-content";
import { Head, usePage } from '@inertiajs/react';
import { Briefcase, MapPin, Clock, ArrowRight } from 'lucide-react';
import Header3 from '@/components/ui/header-3';
import CTAFooter from '@/components/ui/cta-footer';
import ScrollMeter from '@/components/ui/scroll-meter';

/**
 * Formation — Careers Page
 * Palette: #373461 · #0A1F1C · #F7F5F0
 *
 * Content comes from the pages module (Admin > Website Pages > Careers)
 * rather than being hardcoded here. The constants below are fallback
 * content only, used if this page hasn't been seeded/edited yet (see
 * PageContentSeeder::seedCareers).
 */

type Role = {
  title: string;
  department?: string;
  location?: string;
  type?: string;
};

const DEFAULT_HERO = {
  eyebrow: 'Careers',
  title: 'Help us build Nigeria\'s business infrastructure',
  intro:
    'We\'re a small, hybrid team of legal, engineering, and client-advisory professionals working to make company registration and compliance simple for every Nigerian founder.',
};

const DEFAULT_PERKS: string[] = ['Hybrid working', 'CPD funding', 'Health coverage', 'Annual retreat'];

const DEFAULT_ROLES: Role[] = [];

const DEFAULT_HOW_TO_APPLY = {
  text: 'Don\'t see the right role listed? We\'re always happy to hear from strong candidates — send your CV and a short note on what you\'d like to work on.',
  email: 'careers@dasformation.ng',
};

export default function CareersPage() {
  const { sections } = usePage().props as any;

  const hero = sections?.hero?.title ? { ...DEFAULT_HERO, ...sections.hero } : DEFAULT_HERO;
  const LABELS = withDefaults(
    {
      noRolesMessage:
        "We don't have any open roles listed right now, but we're always happy to hear from strong candidates — see below for how to reach us.",
      helpTitle: "Don't see the right role?",
    },
    sections?.labels,
  );
  const perks: string[] = sections?.perks?.length ? sections.perks : DEFAULT_PERKS;
  const roles: Role[] = sections?.open_roles ?? DEFAULT_ROLES;
  const howToApply = sections?.how_to_apply?.email
    ? { ...DEFAULT_HOW_TO_APPLY, ...sections.how_to_apply }
    : DEFAULT_HOW_TO_APPLY;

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

            {perks.length > 0 && (
              <div className="mt-6 sm:mt-8 flex flex-wrap gap-2.5 sm:gap-3">
                {perks.map((perk) => (
                  <span
                    key={perk}
                    className="rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs sm:text-sm font-medium text-white/80"
                  >
                    {perk}
                  </span>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* ════════════════════════════════
            OPEN ROLES
        ════════════════════════════════ */}
        <section className="bg-white py-12 sm:py-20">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-10">
            <div className="flex items-center gap-2 mb-6">
              <span className="h-px w-8 bg-gray-300" />
              <span className="text-xs font-semibold uppercase tracking-widest text-gray-400">
                Open roles
              </span>
            </div>

            {roles.length > 0 ? (
              <div className="space-y-4">
                {roles.map((role) => (
                  <div
                    key={role.title}
                    className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-2xl border border-[#0A1F1C]/10 bg-white p-5 sm:p-6 shadow-xs hover:shadow-md transition-shadow duration-300"
                  >
                    <div>
                      <p className="font-serif text-base sm:text-lg font-semibold text-[#0A1F1C]">
                        {role.title}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-[#0A1F1C]/60">
                        {role.department && (
                          <span className="inline-flex items-center gap-1.5">
                            <Briefcase size={14} /> {role.department}
                          </span>
                        )}
                        {role.location && (
                          <span className="inline-flex items-center gap-1.5">
                            <MapPin size={14} /> {role.location}
                          </span>
                        )}
                        {role.type && (
                          <span className="inline-flex items-center gap-1.5">
                            <Clock size={14} /> {role.type}
                          </span>
                        )}
                      </div>
                    </div>
                    <a
                      href={`mailto:${howToApply.email}?subject=${encodeURIComponent(`Application: ${role.title}`)}`}
                      className="group inline-flex items-center justify-center gap-2 rounded-full bg-[#373461] px-5 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-[#2a2850] transition-colors shrink-0"
                    >
                      Apply <ArrowRight size={14} className="group-hover:translate-x-0.5 transition-transform" />
                    </a>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm sm:text-base leading-relaxed text-[#0A1F1C]/60">
                {LABELS.noRolesMessage}
              </p>
            )}
          </div>
        </section>

        {/* ════════════════════════════════
            HOW TO APPLY
        ════════════════════════════════ */}
        <section className="bg-gray-50 py-12 sm:py-20">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-10 text-center">
            <h2 className="font-serif text-xl sm:text-2xl text-[#373461] font-bold sm:font-semibold">
              {LABELS.helpTitle}
            </h2>
            <p className="mt-3 text-sm sm:text-base leading-relaxed text-[#373461]/70 max-w-2xl mx-auto">
              {howToApply.text}
            </p>
            <a
              href={`mailto:${howToApply.email}`}
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#373461] px-6 py-3 text-xs sm:text-sm font-semibold text-white hover:bg-[#2a2850] transition-colors"
            >
              {howToApply.email}
            </a>
          </div>
        </section>
      </div>

      <CTAFooter />
    </>
  );
}