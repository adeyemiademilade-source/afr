import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePage, router } from "@inertiajs/react";
import { X, ArrowLeft, ArrowRight, Loader2, CheckCircle2, Pencil, Send } from "lucide-react";
import { IntakeQuestionList } from "@/components/intake/intake-field";
import { IntakeProgress } from "@/components/intake/intake-progress";
import {
  type IntakeQuestion,
  dropHiddenAnswers,
  questionType,
  segmentQuestions,
  visibleQuestions,
} from "@/lib/intake-questions";

const BRAND = "#373461";

/** Most questions shown on one step; longer sections are split into "1/2", "2/2"… */
const MAX_PER_STEP = 6;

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

type Answers = Record<number, Record<string, string>>;

type Step =
  | { kind: "details" }
  | { kind: "questions"; serviceId: number; serviceName: string; title: string; questions: IntakeQuestion[] }
  | { kind: "review" };

/** Quote requests never block on a missing answer — a lead with gaps is still useful to staff. */
function relax(q: IntakeQuestion): IntakeQuestion {
  return { ...q, required: false, fields: q.fields?.map((f) => ({ ...f, required: false })) };
}

/** Splits a long section into step-sized pages; long answers (text areas, groups) count double. */
function chunk(questions: IntakeQuestion[]): IntakeQuestion[][] {
  const weigh = (q: IntakeQuestion) => (questionType(q) === "group" || questionType(q) === "textarea" ? 2 : 1);
  const pages: IntakeQuestion[][] = [];
  let current: IntakeQuestion[] = [];
  let weight = 0;

  for (const q of questions) {
    const w = weigh(q);
    if (current.length > 0 && weight + w > MAX_PER_STEP) {
      pages.push(current);
      current = [];
      weight = 0;
    }
    current.push(q);
    weight += w;
  }
  if (current.length > 0) pages.push(current);

  // Never leave a lonely last question on a page of its own.
  const last = pages[pages.length - 1];
  const before = pages[pages.length - 2];
  if (before && last.length === 1 && before.reduce((n, q) => n + weigh(q), 0) + weigh(last[0]) <= MAX_PER_STEP + 1) {
    before.push(last[0]);
    pages.pop();
  }

  return pages;
}

/** Name / email / phone are asked once on the details step (or known from the account) — not again per service. */
const IDENTITY_PREFILLS = new Set(["user.name", "user.email", "user.phone"]);
const isIdentity = (q: IntakeQuestion) => !!q.prefill && IDENTITY_PREFILLS.has(q.prefill);

/** The section each question belongs to (a heading applies until the next heading). */
function sectionOf(list: IntakeQuestion[]): Map<string, string | undefined> {
  const map = new Map<string, string | undefined>();
  let current: string | undefined;
  for (const q of list) {
    if (q.section) current = q.section;
    map.set(q.key, current);
  }
  return map;
}

/**
 * After some questions are left out (identity or shared ones), put each section's heading
 * back on the first question that remains in it, so no step loses its title.
 */
function reheading(kept: IntakeQuestion[], sections: Map<string, string | undefined>): IntakeQuestion[] {
  let last: string | undefined;
  return kept.map((q) => {
    const wanted = sections.get(q.key);
    const { section: _drop, ...rest } = q;
    const out = wanted && wanted !== last ? { ...rest, section: wanted } : rest;
    last = wanted;
    return out;
  });
}

/**
 * "Get custom quote" / "Request custom quote" (the Services marketplace on
 * /packages, and a service's own page) opens this. Deliberately NOT the order
 * wizard (OrderModal/buildPackageSnapshot) — both the wizard and
 * Client\ServiceOrderController are single-item (one service_id per
 * submission), but a quote can cover several services at once, so there's no
 * "one order" this could become. It posts a lightweight lead instead
 * (QuoteRequestController): the selection plus whatever the client answered
 * against each selected service's own intake_questions. Staff review it and
 * place the real per-service orders by hand — nothing here provisions
 * anything, so guests can submit freely, same as the CAC/domain name-search
 * tools.
 *
 * The form is a stepper rather than one long scroll, because a single
 * service can carry 30+ questions:
 *
 *   1. Your details (guests only — signed-in clients skip it)
 *   2. For each selected service, its questions one section at a time, long
 *      sections split into short pages
 *   3. Review & send
 *
 * Every answer stays optional here (an order needs them; a quote doesn't), so
 * each page can simply be skipped. A question that several selected services
 * share (same key, label and type — e.g. business name, email, phone) is
 * asked once, on the first service that has it, and its answer is copied to
 * every other service in the payload. The request body is unchanged:
 * services[].answers plus name / email / phone / notes.
 */
export default function QuoteRequestModal({ services, onClose }: QuoteRequestModalProps) {
  const { auth } = usePage().props as any;
  const authedUser = auth?.user ?? null;

  // Every service's questions, made optional.
  const questionsByService = useMemo(() => {
    const map = new Map<number, IntakeQuestion[]>();
    for (const s of services) map.set(s.id, (s.intake_questions ?? []).map(relax));
    return map;
  }, [services]);

  // What the client is actually asked: everything except the identity questions above.
  const askableByService = useMemo(() => {
    const map = new Map<number, IntakeQuestion[]>();
    for (const s of services) {
      const all = questionsByService.get(s.id) ?? [];
      map.set(s.id, reheading(all.filter((q) => !isIdentity(q)), sectionOf(all)));
    }
    return map;
  }, [services, questionsByService]);

  // Which services share each question, so one answer fills them all.
  const { owned, mirrors } = useMemo(() => {
    const first = new Map<string, { owner: number; label: string; type: string }>();
    const ownedBy = new Map<number, IntakeQuestion[]>();
    const mirrorMap = new Map<string, number[]>(); // `${ownerId}:${key}` -> other service ids

    for (const s of services) {
      const mine: IntakeQuestion[] = [];
      for (const q of askableByService.get(s.id) ?? []) {
        const seen = first.get(q.key);
        if (seen && seen.label === q.label && seen.type === questionType(q)) {
          const id = `${seen.owner}:${q.key}`;
          mirrorMap.set(id, [...(mirrorMap.get(id) ?? []), s.id]);
        } else {
          if (!seen) first.set(q.key, { owner: s.id, label: q.label, type: questionType(q) });
          mine.push(q);
        }
      }
      ownedBy.set(s.id, reheading(mine, sectionOf(askableByService.get(s.id) ?? [])));
    }

    return { owned: ownedBy, mirrors: mirrorMap };
  }, [services, askableByService]);

  const [answers, setAnswers] = useState<Answers>({});
  const [name, setName] = useState(authedUser?.name ?? "");
  const [email, setEmail] = useState(authedUser?.email ?? "");
  const [phone, setPhone] = useState(authedUser?.phone ?? "");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [detailsTouched, setDetailsTouched] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);

  const bodyRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  function setAnswer(serviceId: number, key: string, value: string) {
    setAnswers((prev) => {
      const next: Answers = { ...prev, [serviceId]: { ...prev[serviceId], [key]: value } };
      for (const other of mirrors.get(`${serviceId}:${key}`) ?? []) {
        next[other] = { ...next[other], [key]: value };
      }
      return next;
    });
  }

  // Signed-out visitors must give a name and email; signed-in clients already have both.
  const emailOk = /^\S+@\S+\.\S+$/.test(email.trim());
  const detailsError: Record<string, string> = {};
  if (!authedUser) {
    if (!name.trim()) detailsError.name = "Please tell us your name.";
    if (!emailOk) detailsError.email = "Please enter a valid email address.";
  }
  const detailsValid = Object.keys(detailsError).length === 0;

  // The steps depend on the answers (conditional questions appear and disappear).
  const steps: Step[] = useMemo(() => {
    const list: Step[] = [];
    if (!authedUser) list.push({ kind: "details" });

    for (const s of services) {
      const segments = segmentQuestions(owned.get(s.id) ?? [], answers[s.id] ?? {});
      for (const segment of segments) {
        const pages = chunk(segment.questions);
        pages.forEach((questions, i) => {
          const base = segment.title ?? "About this service";
          list.push({
            kind: "questions",
            serviceId: s.id,
            serviceName: s.name,
            title: pages.length > 1 ? `${base} (${i + 1}/${pages.length})` : base,
            questions,
          });
        });
      }
    }

    list.push({ kind: "review" });
    return list;
  }, [services, owned, answers, authedUser]);

  const current = steps[Math.min(stepIndex, steps.length - 1)];
  const isLast = stepIndex >= steps.length - 1;

  // Chips above the bar: one per service that has questions.
  const chips = useMemo(() => {
    return services
      .filter((s) => steps.some((st) => st.kind === "questions" && st.serviceId === s.id))
      .map((s) => {
        const indexes = steps
          .map((st, i) => (st.kind === "questions" && st.serviceId === s.id ? i : -1))
          .filter((i) => i >= 0);
        return {
          name: s.name,
          active: current.kind === "questions" && current.serviceId === s.id,
          done: indexes.length > 0 && Math.max(...indexes) < stepIndex,
        };
      });
  }, [services, steps, current, stepIndex]);

  // New step: back to the top, and announce the heading to screen readers.
  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 });
    headingRef.current?.focus({ preventScroll: true });
  }, [stepIndex]);

  // Escape closes, and the page behind doesn't scroll.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) onClose();
    };
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [onClose, submitting]);

  function next() {
    if (current.kind === "details") {
      setDetailsTouched(true);
      if (!detailsValid) return;
    }
    setStepIndex((i) => Math.min(i + 1, steps.length - 1));
  }

  function back() {
    setStepIndex((i) => Math.max(i - 1, 0));
  }

  function goToService(serviceId: number) {
    const i = steps.findIndex((st) => st.kind === "questions" && st.serviceId === serviceId);
    if (i >= 0) setStepIndex(i);
  }

  // How many of a service's visible questions have an answer (shared answers count for every service).
  function progressFor(serviceId: number) {
    const all = visibleQuestions(askableByService.get(serviceId) ?? [], answers[serviceId] ?? {});
    const done = all.filter((q) => (answers[serviceId]?.[q.key] ?? "").trim() !== "").length;
    return { done, total: all.length };
  }

  function submit() {
    if (!authedUser && !detailsValid) {
      setDetailsTouched(true);
      setStepIndex(0);
      return;
    }

    setSubmitting(true);
    setErrors({});

    router.post(
      "/quote-requests",
      {
        services: services.map((s) => {
          const clean = dropHiddenAnswers(askableByService.get(s.id) ?? [], answers[s.id] ?? {});
          const filled: Record<string, string> = Object.fromEntries(
            Object.entries(clean).filter(([, v]) => (v ?? "").trim() !== "")
          );

          // The identity questions were answered on the details step / by the account.
          const identity: Record<string, string> = {
            "user.name": (authedUser?.name ?? name).trim(),
            "user.email": (authedUser?.email ?? email).trim(),
            "user.phone": phone.trim(),
          };
          for (const q of questionsByService.get(s.id) ?? []) {
            if (isIdentity(q) && identity[q.prefill as string]) filled[q.key] = identity[q.prefill as string];
          }

          return { service_id: s.id, answers: filled };
        }),
        name: authedUser ? undefined : name.trim(),
        email: authedUser ? undefined : email.trim(),
        phone: phone.trim() || undefined,
        notes: notes.trim() || undefined,
      },
      {
        preserveScroll: true,
        onSuccess: () => setSubmitted(true),
        onError: (errs) => {
          const e = errs as Record<string, string>;
          setErrors(e);
          // A problem with name/email belongs on the first step.
          if (!authedUser && (e.name || e.email)) {
            setDetailsTouched(true);
            setStepIndex(0);
          }
        },
        onFinish: () => setSubmitting(false),
      }
    );
  }

  const inputClass =
    "w-full rounded-xl border border-[#0A1F1C]/15 px-3.5 py-2.5 text-[14px] text-[#0A1F1C] outline-none focus:border-[#373461]";
  const labelClass = "mb-1 block text-[12.5px] font-semibold text-[#0A1F1C]/60";

  return createPortal(
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center p-0 sm:items-center sm:p-4"
      onMouseDown={() => !submitting && onClose()}
    >
      <div className="absolute inset-0 bg-[#0A1F1C]/60 backdrop-blur-sm" />

      <div
        className="relative flex max-h-[96vh] w-full max-w-xl flex-col rounded-t-3xl bg-white shadow-2xl sm:max-h-[92vh] sm:rounded-3xl"
        onMouseDown={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Request a custom quote"
      >
        <button
          onClick={onClose}
          aria-label="Close"
          className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full text-[#0A1F1C]/40 transition hover:bg-[#0A1F1C]/5 hover:text-[#0A1F1C]"
        >
          <X size={18} />
        </button>

        {submitted ? (
          <div className="overflow-y-auto p-6 pr-12">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl" style={{ background: BRAND + "18" }}>
              <CheckCircle2 size={22} style={{ color: BRAND }} />
            </span>
            <h3 className="mt-4 font-serif text-xl font-semibold leading-snug text-[#0A1F1C]">Request sent</h3>
            <p className="mt-2 text-[13.5px] leading-relaxed text-[#0A1F1C]/60">
              Thanks — we've received your request for {services.length} service{services.length > 1 ? "s" : ""}. Our
              team will be in touch within one business day with a tailored proposal.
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
          <>
            {/* header: where the client is */}
            <div className="shrink-0 px-5 pb-3 pr-14 pt-5 sm:px-6">
              <p className="text-[11px] font-bold uppercase tracking-widest" style={{ color: BRAND }}>
                Custom quote · {services.length} service{services.length > 1 ? "s" : ""}
              </p>
              <div className="mt-2">
                <IntakeProgress
                  current={stepIndex}
                  total={steps.length}
                  groups={chips}
                  group={current.kind === "questions" ? current.serviceName : null}
                  title={
                    current.kind === "details" ? "Your details" : current.kind === "review" ? "Review and send" : current.title
                  }
                />
              </div>
            </div>

            {/* the current step */}
            <div ref={bodyRef} className="min-h-0 flex-1 overflow-y-auto px-5 pb-4 sm:px-6">
              {current.kind === "details" && (
                <div>
                  <h3 ref={headingRef} tabIndex={-1} className="font-serif text-lg font-semibold text-[#0A1F1C] outline-none">
                    Who should we send the quote to?
                  </h3>
                  <p className="mt-1 text-[13px] leading-relaxed text-[#0A1F1C]/55">
                    Just the basics first. Then a few quick questions about each service — all optional.
                  </p>

                  <div className="mt-4 space-y-3">
                    <div>
                      <label htmlFor="quote-name" className={labelClass}>
                        Your name
                      </label>
                      <input
                        id="quote-name"
                        type="text"
                        autoComplete="name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className={inputClass}
                      />
                      {(errors.name || (detailsTouched && detailsError.name)) && (
                        <p className="mt-1 text-[11.5px] text-red-600">{errors.name ?? detailsError.name}</p>
                      )}
                    </div>
                    <div>
                      <label htmlFor="quote-email" className={labelClass}>
                        Email
                      </label>
                      <input
                        id="quote-email"
                        type="email"
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className={inputClass}
                      />
                      {(errors.email || (detailsTouched && detailsError.email)) && (
                        <p className="mt-1 text-[11.5px] text-red-600">{errors.email ?? detailsError.email}</p>
                      )}
                    </div>
                    <div>
                      <label htmlFor="quote-phone" className={labelClass}>
                        Phone / WhatsApp (optional)
                      </label>
                      <input
                        id="quote-phone"
                        type="tel"
                        autoComplete="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                  </div>
                </div>
              )}

              {current.kind === "questions" && (
                <div>
                  <h3 ref={headingRef} tabIndex={-1} className="font-serif text-lg font-semibold text-[#0A1F1C] outline-none">
                    {current.title}
                  </h3>
                  <p className="mt-1 text-[12.5px] text-[#0A1F1C]/50">
                    {current.serviceName} · all questions are optional — skip anything you're unsure about.
                  </p>
                  <div className="mt-4 space-y-4">
                    <IntakeQuestionList
                      questions={current.questions}
                      answers={answers[current.serviceId] ?? {}}
                      onChange={(key, value) => setAnswer(current.serviceId, key, value)}
                      variant="portal"
                      hideSections
                    />
                  </div>
                </div>
              )}

              {current.kind === "review" && (
                <div>
                  <h3 ref={headingRef} tabIndex={-1} className="font-serif text-lg font-semibold text-[#0A1F1C] outline-none">
                    Ready to send?
                  </h3>
                  <p className="mt-1 text-[13px] leading-relaxed text-[#0A1F1C]/55">
                    We'll reply within one business day with a tailored proposal. You can go back and add detail to any
                    service first.
                  </p>

                  <ul className="mt-4 divide-y divide-[#0A1F1C]/8 rounded-2xl border border-[#0A1F1C]/10">
                    {services.map((s) => {
                      const { done, total } = progressFor(s.id);
                      const hasSteps = steps.some((st) => st.kind === "questions" && st.serviceId === s.id);
                      return (
                        <li key={s.id} className="flex items-center justify-between gap-3 px-4 py-3">
                          <div className="min-w-0">
                            <p className="truncate text-[13.5px] font-semibold text-[#0A1F1C]">{s.name}</p>
                            <p className="text-[12px] text-[#0A1F1C]/50">
                              {total === 0 ? "No questions for this service" : `${done} of ${total} questions answered`}
                            </p>
                          </div>
                          {hasSteps && (
                            <button
                              type="button"
                              onClick={() => goToService(s.id)}
                              className="flex shrink-0 items-center gap-1 text-[12.5px] font-semibold hover:underline"
                              style={{ color: BRAND }}
                            >
                              <Pencil size={12} /> Edit
                            </button>
                          )}
                        </li>
                      );
                    })}
                  </ul>

                  <div className="mt-4 space-y-3">
                    {authedUser && (
                      <div>
                        <label htmlFor="quote-phone-review" className={labelClass}>
                          Phone / WhatsApp (optional)
                        </label>
                        <input
                          id="quote-phone-review"
                          type="tel"
                          autoComplete="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          className={inputClass}
                        />
                      </div>
                    )}
                    <div>
                      <label htmlFor="quote-notes" className={labelClass}>
                        Anything else? (optional)
                      </label>
                      <textarea
                        id="quote-notes"
                        rows={3}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                  </div>

                  {errors.services && <p className="mt-3 text-[12px] text-red-600">{errors.services}</p>}
                  {(errors.phone || errors.notes) && (
                    <p className="mt-3 text-[12px] text-red-600">{errors.phone ?? errors.notes}</p>
                  )}
                </div>
              )}
            </div>

            {/* footer: always in reach */}
            <div className="flex shrink-0 items-center gap-3 border-t border-[#0A1F1C]/8 px-5 py-3 sm:px-6">
              {stepIndex > 0 && (
                <button
                  type="button"
                  onClick={back}
                  disabled={submitting}
                  className="flex items-center gap-1.5 rounded-xl px-3 py-2.5 text-[13.5px] font-semibold text-[#0A1F1C]/60 transition hover:bg-[#0A1F1C]/5 disabled:opacity-50"
                >
                  <ArrowLeft size={15} /> Back
                </button>
              )}

              <div className="ml-auto flex items-center gap-3">
                {current.kind === "questions" && (
                  <button
                    type="button"
                    onClick={next}
                    className="text-[13px] font-semibold text-[#0A1F1C]/45 hover:text-[#0A1F1C]/70"
                  >
                    Skip
                  </button>
                )}

                {isLast ? (
                  <button
                    type="button"
                    onClick={submit}
                    disabled={submitting}
                    className="flex items-center justify-center gap-2 rounded-2xl px-5 py-3 text-[14px] font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
                    style={{ background: BRAND }}
                  >
                    {submitting ? (
                      <>
                        <Loader2 size={16} className="animate-spin" /> Sending…
                      </>
                    ) : (
                      <>
                        Send quote request <Send size={14} />
                      </>
                    )}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={next}
                    className="flex items-center justify-center gap-2 rounded-2xl px-5 py-3 text-[14px] font-semibold text-white transition hover:opacity-90"
                    style={{ background: BRAND }}
                  >
                    Continue <ArrowRight size={15} />
                  </button>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>,
    document.body
  );
}