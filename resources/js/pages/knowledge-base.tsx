import React, { useEffect, useMemo, useState } from "react";
import {
  Activity, ArrowLeft, BookOpen, ChevronRight, Clock, CreditCard, FileText,
  HelpCircle, Info, Lightbulb, LifeBuoy, Mail, Rocket, Search,
  ShieldCheck, UserCircle, X,
} from "lucide-react";
import { Head, Link, usePage } from "@inertiajs/react";
import CTAFooter from "@/components/ui/cta-footer";
import ScrollMeter from "@/components/ui/scroll-meter";
import Header3 from "@/components/ui/header-3";
import { withDefaults } from "@/lib/section-content";

/**
 * Knowledge base — customer-facing help guides (single column, no sidebar).
 *
 * All copy comes from the pages module (Admin > Website pages > Knowledge
 * base): `hero`, `labels`, `contact_card`, the `categories` list and the
 * `articles` list. Defaults live in
 * database/seeders/page_content/marketing_extras.json and are applied by the
 * ensure_knowledge_base_page migration.
 *
 * Icons are stored as strings in JSON, so ICON_MAP maps them back to components.
 */
const ICON_MAP: Record<string, React.ComponentType<{ size?: number; className?: string; style?: React.CSSProperties }>> = {
  BookOpen, Rocket, CreditCard, FileText, Activity, Search, ShieldCheck, UserCircle, HelpCircle, LifeBuoy,
};

type Category = { id: string; label: string; icon?: string; color?: string };
type Article = {
  id: string;
  category: string;
  title: string;
  summary: string;
  read_minutes?: number;
  body?: string[];
  steps?: string[];
  tips?: string[];
  note?: string;
};

const INK = "#0A1F1C";
const BRAND = "#34325d";
const GOLD = "#D4A954";

function articleIdFromHash(): string | null {
  if (typeof window === "undefined") return null;
  const h = window.location.hash.replace(/^#/, "");
  if (!h) return null;
  try {
    return decodeURIComponent(h);
  } catch {
    return null; // malformed hash (for example "#%E0%A4%A") must never crash the page
  }
}

/** "Open: we have your ticket" style lines are shown as a term / definition list. */
const TERM_LINE = /^([A-Z][^:.]{1,32}):\s+(.+)$/;

type Block = { kind: "p"; text: string } | { kind: "terms"; items: { term: string; text: string }[] };

function toBlocks(paragraphs: string[]): Block[] {
  const out: Block[] = [];
  for (const text of paragraphs) {
    const m = text.match(TERM_LINE);
    if (m) {
      const last = out[out.length - 1];
      const item = { term: m[1], text: m[2] };
      if (last && last.kind === "terms") last.items.push(item);
      else out.push({ kind: "terms", items: [item] });
    } else {
      out.push({ kind: "p", text });
    }
  }
  return out;
}

function Prose({ paragraphs }: { paragraphs: string[] }) {
  return (
    <div className="space-y-4">
      {toBlocks(paragraphs).map((b, i) =>
        b.kind === "p" ? (
          <p key={i} className="text-[15px] sm:text-[16px] leading-[1.8] text-[#0A1F1C]/80">{b.text}</p>
        ) : (
          <dl key={i} className="divide-y divide-[#0A1F1C]/10 rounded-xl border border-[#0A1F1C]/10 bg-white">
            {b.items.map((it, j) => (
              <div key={j} className="grid gap-1 px-4 py-3.5 sm:grid-cols-[11rem_1fr] sm:gap-4">
                <dt className="text-[14px] font-semibold" style={{ color: BRAND }}>{it.term}</dt>
                <dd className="text-[14px] sm:text-[15px] leading-relaxed text-[#0A1F1C]/75">{it.text}</dd>
              </div>
            ))}
          </dl>
        ),
      )}
    </div>
  );
}

export default function KnowledgeBasePage() {
  const { sections } = usePage().props as any;

  const HERO = withDefaults(
    {
      eyebrow: "Knowledge base",
      title: "Guides to help you",
      title_emphasis: "get it done.",
      intro: "Step-by-step answers on ordering, paying, uploading documents and tracking your order.",
      search_placeholder: "Search guides",
    },
    sections?.hero,
  );
  const LABELS = withDefaults(
    {
      browseLabel: "Browse by topic",
      backLabel: "All guides",
      relatedLabel: "Related guides",
      noResultsTitle: "No guides match your search.",
      noResultsHint: "Try different words or browse a topic.",
      showAllLabel: "Show all guides",
      tipsLabel: "Helpful tips",
      stepsLabel: "Steps",
      readTimeSuffix: "min read",
    },
    sections?.labels,
  );
  const CONTACT = withDefaults(
    {
      title: "Can’t find your answer?",
      body: "Open a support ticket from your portal, message your advisor, or reach our team during business hours.",
      emailLabel: "info@dasformation.com",
      emailHref: "mailto:info@dasformation.com",
      ticketLabel: "Open a support ticket",
      ticketHref: "/portal/support/create",
      faqLabel: "Read the FAQs",
      faqHref: "/faqs",
      contactLabel: "Contact us",
      contactHref: "/contacts",
    },
    sections?.contact_card,
  );

  const categories: Category[] = Array.isArray(sections?.categories) ? sections.categories : [];
  const topics = categories.filter((c) => c.id !== "all");
  const articles: Article[] = Array.isArray(sections?.articles) ? sections.articles : [];

  const [activeCategory, setActiveCategory] = useState("all");
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);

  // Deep links: /knowledge-base#upload-documents opens that guide.
  useEffect(() => {
    const sync = () => {
      const id = articleIdFromHash();
      setOpenId(id && articles.some((a) => a.id === id) ? id : null);
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, [articles.length]);

  function openArticle(id: string) {
    window.location.hash = encodeURIComponent(id);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function closeArticle() {
    history.pushState(history.state, "", window.location.pathname + window.location.search);
    setOpenId(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const categoryOf = (id: string) => categories.find((c) => c.id === id);
  const categoryLabel = (id: string) => categoryOf(id)?.label ?? "";

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return articles.filter((a) => {
      if (activeCategory !== "all" && a.category !== activeCategory) return false;
      if (!q) return true;
      const haystack = [a.title, a.summary, ...(a.body ?? []), ...(a.steps ?? []), ...(a.tips ?? []), a.note ?? ""]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [articles, activeCategory, query]);

  const counts = useMemo(() => {
    const out: Record<string, number> = { all: articles.length };
    for (const a of articles) out[a.category] = (out[a.category] ?? 0) + 1;
    return out;
  }, [articles]);

  const grouped = activeCategory === "all" && !query.trim();
  const current = openId ? articles.find((a) => a.id === openId) ?? null : null;
  const related = current
    ? articles.filter((a) => a.category === current.category && a.id !== current.id).slice(0, 3)
    : [];

  const renderCard = (a: Article) => (
      <button
        key={a.id}
        type="button"
        onClick={() => openArticle(a.id)}
        className="group flex h-full w-full flex-col rounded-xl border border-[#0A1F1C]/10 bg-white p-5 text-left transition hover:border-[#34325d]/40 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#34325d]"
      >
        <span className="text-[15px] sm:text-[16px] font-semibold leading-snug" style={{ color: INK }}>{a.title}</span>
        <span className="mt-2 block text-[13.5px] leading-relaxed text-[#0A1F1C]/60">{a.summary}</span>
        <span className="mt-auto flex items-center justify-between pt-4 text-[12px] text-[#0A1F1C]/50">
          <span className="inline-flex items-center gap-1">
            <Clock size={12} aria-hidden="true" /> {a.read_minutes ?? 1} {LABELS.readTimeSuffix}
          </span>
          <ChevronRight size={16} className="text-[#34325d] transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </span>
      </button>
  );

  const contactBanner = (
    <div className="mt-14 rounded-2xl bg-gradient-to-r from-[#27264b] to-[#0a0921] p-6 sm:p-8 text-white">
      <h2 className="font-serif text-xl sm:text-2xl font-semibold">{CONTACT.title}</h2>
      <p className="mt-2 max-w-xl text-[14px] sm:text-[15px] leading-relaxed text-white/70">{CONTACT.body}</p>
      <div className="mt-5 flex flex-wrap gap-3">
        <Link href={CONTACT.ticketHref} className="inline-flex items-center gap-2 rounded-lg bg-[#D4A954] px-4 py-2.5 text-[14px] font-semibold text-[#0A1F1C] hover:brightness-95">
          <LifeBuoy size={16} aria-hidden="true" /> {CONTACT.ticketLabel}
        </Link>
        <Link href={CONTACT.faqHref} className="inline-flex items-center gap-2 rounded-lg border border-white/25 px-4 py-2.5 text-[14px] font-semibold hover:bg-white/10">
          <HelpCircle size={16} aria-hidden="true" /> {CONTACT.faqLabel}
        </Link>
        <a href={CONTACT.emailHref} className="inline-flex items-center gap-2 rounded-lg border border-white/25 px-4 py-2.5 text-[14px] font-semibold hover:bg-white/10">
          <Mail size={16} aria-hidden="true" /> {CONTACT.emailLabel}
        </a>
      </div>
    </div>
  );

  return (
    <>
      <Head title={current ? `${current.title} — Knowledge base` : "Knowledge base"}>
        <link rel="preconnect" href="https://fonts.bunny.net" />
        <link href="https://fonts.bunny.net/css?family=instrument-sans:400,500,600" rel="stylesheet" />
      </Head>

      <div className="font-sans antialiased bg-white overflow-x-hidden">
        <ScrollMeter containerRef={null} />
        <Header3 />

        {/* ── Hero with search ── */}
        <section className="relative overflow-hidden bg-gradient-to-r from-[#27264b] to-[#0a0921]">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10 py-10 sm:py-14 lg:py-16">
            <div className="flex items-center gap-2 mb-4">
              <span className="h-px w-8 bg-gray-400" />
              <span className="text-xs font-semibold tracking-wide text-gray-300">{HERO.eyebrow}</span>
            </div>
            <h1 className="font-serif text-[1.75rem] leading-tight sm:text-5xl tracking-tight text-white font-bold sm:font-normal">
              {HERO.title} <span className="italic">{HERO.title_emphasis}</span>
            </h1>
            <p className="mt-4 text-sm sm:text-base lg:text-[17px] leading-relaxed text-white/65 max-w-2xl">{HERO.intro}</p>

            <form
              role="search"
              onSubmit={(e) => e.preventDefault()}
              className="mt-7 flex max-w-xl items-center gap-2 rounded-xl bg-white px-4 py-3 shadow-lg focus-within:ring-2 focus-within:ring-[#D4A954]"
            >
              <Search size={18} className="shrink-0 text-[#0A1F1C]/40" aria-hidden="true" />
              <label htmlFor="kb-search" className="sr-only">Search guides</label>
              <input
                id="kb-search"
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  if (openId) closeArticle();
                }}
                placeholder={HERO.search_placeholder}
                className="w-full bg-transparent text-[15px] text-[#0A1F1C] placeholder:text-[#0A1F1C]/40 focus:outline-none"
              />
              {query && (
                <button type="button" onClick={() => setQuery("")} aria-label="Clear search" className="text-[#0A1F1C]/40 hover:text-[#0A1F1C]">
                  <X size={16} />
                </button>
              )}
            </form>
          </div>
        </section>

        {current ? (
          /* ───────────── Single guide: one centred column ───────────── */
          <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10 py-10 sm:py-14">
            <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap items-center gap-2 text-[13px] text-[#0A1F1C]/55">
              <button type="button" onClick={closeArticle} className="inline-flex items-center gap-1.5 font-semibold text-[#34325d] hover:underline">
                <ArrowLeft size={14} aria-hidden="true" /> {LABELS.backLabel}
              </button>
              <span aria-hidden="true">/</span>
              <span>{categoryLabel(current.category)}</span>
            </nav>

            <article className="max-w-3xl">
              <h2 className="font-serif text-[1.75rem] sm:text-4xl leading-tight font-bold sm:font-semibold" style={{ color: INK }}>{current.title}</h2>
              <p className="mt-4 text-[16px] sm:text-[18px] leading-relaxed text-[#0A1F1C]/70">{current.summary}</p>
              <p className="mt-4 inline-flex items-center gap-1.5 text-[13px] text-[#0A1F1C]/50">
                <Clock size={13} aria-hidden="true" /> {current.read_minutes ?? 1} {LABELS.readTimeSuffix}
              </p>

              <hr className="my-8 border-[#0A1F1C]/10" />

              <div className="space-y-9">
                {current.steps && current.steps.length > 0 ? (
                  <>
                    {current.body && current.body.length > 0 && <Prose paragraphs={current.body.slice(0, 1)} />}
                    <div>
                      <h3 className="mb-4 text-xl font-semibold" style={{ color: INK }}>{LABELS.stepsLabel}</h3>
                      <ol className="space-y-4">
                        {current.steps.map((s, i) => (
                          <li key={i} className="flex gap-4">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#34325d] text-[14px] font-bold text-white">{i + 1}</span>
                            <span className="pt-1 text-[15px] sm:text-[16px] leading-relaxed text-[#0A1F1C]/80">{s}</span>
                          </li>
                        ))}
                      </ol>
                    </div>
                    {current.body && current.body.length > 1 && <Prose paragraphs={current.body.slice(1)} />}
                  </>
                ) : (
                  current.body && current.body.length > 0 && <Prose paragraphs={current.body} />
                )}

                {current.note && (
                  <div className="flex gap-3 rounded-xl border border-[#34325d]/20 bg-[#34325d]/5 p-4 sm:p-5">
                    <Info size={20} className="mt-0.5 shrink-0 text-[#34325d]" aria-hidden="true" />
                    <p className="text-[14px] sm:text-[15px] leading-relaxed text-[#0A1F1C]/80">{current.note}</p>
                  </div>
                )}

                {current.tips && current.tips.length > 0 && (
                  <div className="rounded-xl bg-[#D4A954]/10 p-5 sm:p-6">
                    <h3 className="mb-3 flex items-center gap-2 text-lg font-semibold" style={{ color: INK }}>
                      <Lightbulb size={18} style={{ color: GOLD }} aria-hidden="true" /> {LABELS.tipsLabel}
                    </h3>
                    <ul className="space-y-2.5">
                      {current.tips.map((t, i) => (
                        <li key={i} className="flex gap-3 text-[15px] leading-relaxed text-[#0A1F1C]/80">
                          <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: GOLD }} />
                          {t}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </article>

            {related.length > 0 && (
              <div className="mt-14">
                <h3 className="mb-4 text-xl font-semibold" style={{ color: INK }}>{LABELS.relatedLabel}</h3>
                <div className="grid gap-3 sm:grid-cols-3">
                  {related.map((r) => renderCard(r))}
                </div>
              </div>
            )}

            <span>{contactBanner}</span>
          </section>
        ) : (
          /* ───────────── Index: topic filters on top, guides below ───────────── */
          <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10 py-10 sm:py-14">
            <p className="mb-3 text-sm font-semibold text-[#0A1F1C]/60">{LABELS.browseLabel}</p>
            <nav aria-label="Topics" className="flex flex-wrap gap-2">
              {categories.map((cat) => {
                const isActive = activeCategory === cat.id;
                const Icon = ICON_MAP[cat.icon ?? ""] ?? HelpCircle;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => { setActiveCategory(cat.id); setQuery(""); }}
                    className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-[13px] font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#34325d] ${
                      isActive
                        ? "border-[#34325d] bg-[#34325d] text-white"
                        : "border-[#0A1F1C]/15 bg-white text-[#0A1F1C]/70 hover:border-[#34325d]/50 hover:text-[#34325d]"
                    }`}
                  >
                    <Icon size={14} aria-hidden="true" />
                    {cat.label}
                    <span className={`rounded-full px-1.5 text-[11px] ${isActive ? "bg-white/20" : "bg-[#0A1F1C]/8 text-[#0A1F1C]/55"}`}>
                      {counts[cat.id] ?? 0}
                    </span>
                  </button>
                );
              })}
            </nav>

            <div className="mt-8 mb-5 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-serif text-xl sm:text-2xl font-bold sm:font-semibold" style={{ color: INK }}>
                {query ? `Results for “${query}”` : activeCategory === "all" ? "All guides" : categoryLabel(activeCategory)}
              </h2>
              <p className="text-[13px] text-[#0A1F1C]/55" aria-live="polite">
                <span>{filtered.length} guide{filtered.length === 1 ? "" : "s"}</span>
                {(query || activeCategory !== "all") && (
                  <button type="button" onClick={() => { setQuery(""); setActiveCategory("all"); }} className="ml-2 font-semibold text-[#34325d] hover:underline">
                    Clear
                  </button>
                )}
              </p>
            </div>

            {filtered.length === 0 ? (
              <div className="rounded-2xl border border-[#0A1F1C]/10 px-4 py-14 text-center">
                <HelpCircle size={36} className="mx-auto mb-3 text-[#0A1F1C]/20" aria-hidden="true" />
                <p className="text-[15px] font-semibold text-[#0A1F1C]/60">{LABELS.noResultsTitle}</p>
                <p className="mt-1 text-[13px] text-[#0A1F1C]/45">{LABELS.noResultsHint}</p>
                <button type="button" onClick={() => { setQuery(""); setActiveCategory("all"); }} className="mt-4 text-[13px] font-semibold text-[#34325d] hover:underline">
                  {LABELS.showAllLabel}
                </button>
              </div>
            ) : grouped ? (
              <div className="space-y-10">
                {topics.map((t) => {
                  const list = filtered.filter((a) => a.category === t.id);
                  if (list.length === 0) return null;
                  const Icon = ICON_MAP[t.icon ?? ""] ?? HelpCircle;
                  return (
                    <div key={t.id}>
                      <h3 className="mb-4 flex items-center gap-2.5 text-lg font-semibold" style={{ color: INK }}>
                        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#34325d]/10">
                          <Icon size={16} style={{ color: BRAND }} aria-hidden="true" />
                        </span>
                        {t.label}
                      </h3>
                      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {list.map((a) => renderCard(a))}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filtered.map((a) => renderCard(a))}
              </div>
            )}

            <span>{contactBanner}</span>
          </section>
        )}
      </div>

      <CTAFooter />
    </>
  );
}
