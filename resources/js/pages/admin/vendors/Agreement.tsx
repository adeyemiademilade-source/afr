import { Head, Link, useForm } from "@inertiajs/react";
import { route } from "ziggy-js";

type Clause = { title: string; body: string };

type HistoryRow = {
  id: number;
  version: string;
  change_note: string | null;
  author: string | null;
  created_at: string;
  clauses: Clause[];
  accepted_by: number;
  is_current: boolean;
};

const inputClass =
  "w-full rounded-lg border border-[#0A1F1C]/15 bg-white px-3 py-2.5 text-[13.5px] text-[#0A1F1C] focus:border-[#373461] focus:outline-none focus:ring-1 focus:ring-[#373461]/20";

function formatDate(value: string) {
  return new Date(value).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

export default function Agreement({
  current,
  stats,
  history,
  maxClauses,
}: {
  current: { version: string; clauses: Clause[] };
  stats: { on_current: number; on_older: number };
  history: HistoryRow[];
  maxClauses: number;
}) {
  const form = useForm<{ clauses: Clause[]; change_type: "minor" | "new"; change_note: string }>({
    clauses: current.clauses.map((c) => ({ ...c })),
    change_type: "minor",
    change_note: "",
  });
  const errors = form.errors as Record<string, string | undefined>;

  const changed = JSON.stringify(form.data.clauses) !== JSON.stringify(current.clauses);

  function setClause(i: number, patch: Partial<Clause>) {
    form.setData(
      "clauses",
      form.data.clauses.map((c, idx) => (idx === i ? { ...c, ...patch } : c)),
    );
  }

  function move(i: number, dir: -1 | 1) {
    const j = i + dir;
    if (j < 0 || j >= form.data.clauses.length) return;
    const next = [...form.data.clauses];
    [next[i], next[j]] = [next[j], next[i]];
    form.setData("clauses", next);
  }

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    form.put(route("admin.vendor-agreement.update"), {
      preserveScroll: true,
      onSuccess: () => {
        form.setData("change_type", "minor");
        form.setData("change_note", "");
      },
    });
  }

  return (
    <>
      <Head title="Partnership agreement" />

      <div className="mb-4 md:mb-5">
        <Link href={route("admin.vendors.index")} className="text-[12.5px] font-semibold text-[#0A1F1C]/50 hover:text-[#0A1F1C]">
          ← Vendors
        </Link>
        <h1 className="mt-1 font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">Partnership agreement</h1>
        <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
          The terms vendors read and accept at step 3 of onboarding. Version in force: <strong>{current.version}</strong>.
        </p>
      </div>

      <div className="mb-4 grid max-w-3xl grid-cols-2 gap-2.5 md:gap-3">
        <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-3.5">
          <div className="text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">Accepted the current version</div>
          <div className="mt-1 font-serif text-2xl font-semibold text-[#373461]">{stats.on_current}</div>
        </div>
        <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-3.5">
          <div className="text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">On an older version</div>
          <div className={`mt-1 font-serif text-2xl font-semibold ${stats.on_older > 0 ? "text-[#8a6d16]" : "text-[#0A1F1C]/40"}`}>
            {stats.on_older}
          </div>
        </div>
      </div>

      <form onSubmit={submit} className="max-w-3xl space-y-3">
        {form.data.clauses.map((clause, i) => (
          <div key={i} className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="text-[12px] font-semibold uppercase tracking-wide text-[#0A1F1C]/40">Clause {i + 1}</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => move(i, -1)}
                  disabled={i === 0}
                  title="Move up"
                  className="rounded-md border border-[#0A1F1C]/12 px-2 py-1 text-[12px] text-[#0A1F1C]/60 hover:bg-[#0A1F1C]/[0.03] disabled:opacity-30"
                >
                  ↑
                </button>
                <button
                  type="button"
                  onClick={() => move(i, 1)}
                  disabled={i === form.data.clauses.length - 1}
                  title="Move down"
                  className="rounded-md border border-[#0A1F1C]/12 px-2 py-1 text-[12px] text-[#0A1F1C]/60 hover:bg-[#0A1F1C]/[0.03] disabled:opacity-30"
                >
                  ↓
                </button>
                <button
                  type="button"
                  onClick={() => form.setData("clauses", form.data.clauses.filter((_, idx) => idx !== i))}
                  disabled={form.data.clauses.length === 1}
                  title="Remove this clause"
                  className="rounded-md border border-[#0A1F1C]/12 px-2 py-1 text-[12px] text-[#B3401F] hover:bg-[#B3401F]/5 disabled:opacity-30"
                >
                  Remove
                </button>
              </div>
            </div>

            <label className="block">
              <span className="mb-1 block text-[12.5px] font-medium text-[#0A1F1C]/75">Title</span>
              <input className={inputClass} value={clause.title} maxLength={150} onChange={(e) => setClause(i, { title: e.target.value })} />
              {errors[`clauses.${i}.title`] && <span className="mt-1 block text-[11.5px] text-[#B3401F]">{errors[`clauses.${i}.title`]}</span>}
            </label>

            <label className="mt-3 block">
              <span className="mb-1 block text-[12.5px] font-medium text-[#0A1F1C]/75">Text</span>
              <textarea
                rows={5}
                className={inputClass}
                value={clause.body}
                maxLength={5000}
                onChange={(e) => setClause(i, { body: e.target.value })}
              />
              {errors[`clauses.${i}.body`] && <span className="mt-1 block text-[11.5px] text-[#B3401F]">{errors[`clauses.${i}.body`]}</span>}
            </label>
          </div>
        ))}

        {form.data.clauses.length < maxClauses && (
          <button
            type="button"
            onClick={() => form.setData("clauses", [...form.data.clauses, { title: "", body: "" }])}
            className="rounded-lg border border-dashed border-[#373461]/40 px-4 py-2 text-[13px] font-semibold text-[#373461] hover:bg-[#373461]/5"
          >
            + Add a clause
          </button>
        )}
        {errors.clauses && <p className="text-[12.5px] text-[#B3401F]">{errors.clauses}</p>}

        {/* How should this change be handled? */}
        <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-4">
          <div className="mb-2 text-[13.5px] font-semibold text-[#0A1F1C]">How should vendors be told?</div>

          <label
            className={`mb-2 flex cursor-pointer items-start gap-2.5 rounded-xl border px-3 py-2.5 ${
              form.data.change_type === "minor" ? "border-[#373461] bg-[#373461]/5" : "border-[#0A1F1C]/10"
            }`}
          >
            <input
              type="radio"
              name="change_type"
              checked={form.data.change_type === "minor"}
              onChange={() => form.setData("change_type", "minor")}
              className="mt-0.5 accent-[#373461]"
            />
            <span className="text-[13px] text-[#0A1F1C]">
              Small fix — keep the current version
              <span className="block text-[11.5px] text-[#0A1F1C]/50">
                For typos and wording. Vendors who already accepted stay accepted, and nobody is asked again.
              </span>
            </span>
          </label>

          <label
            className={`flex cursor-pointer items-start gap-2.5 rounded-xl border px-3 py-2.5 ${
              form.data.change_type === "new" ? "border-[#373461] bg-[#373461]/5" : "border-[#0A1F1C]/10"
            }`}
          >
            <input
              type="radio"
              name="change_type"
              checked={form.data.change_type === "new"}
              onChange={() => form.setData("change_type", "new")}
              className="mt-0.5 accent-[#373461]"
            />
            <span className="text-[13px] text-[#0A1F1C]">
              Real change — publish a new version
              <span className="block text-[11.5px] text-[#0A1F1C]/50">
                Every vendor must read and accept it again
                {stats.on_current + stats.on_older > 0 ? ` (${stats.on_current + stats.on_older} have accepted so far)` : ""}. The
                earlier wording is kept on record.
              </span>
            </span>
          </label>

          {form.data.change_type === "new" && (
            <label className="mt-3 block">
              <span className="mb-1 block text-[12.5px] font-medium text-[#0A1F1C]/75">What changed?</span>
              <input
                className={inputClass}
                value={form.data.change_note}
                maxLength={500}
                placeholder="e.g. Payment now made within 14 days of approval"
                onChange={(e) => form.setData("change_note", e.target.value)}
              />
              {errors.change_note && <span className="mt-1 block text-[11.5px] text-[#B3401F]">{errors.change_note}</span>}
            </label>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            disabled={form.processing || !changed}
            className="rounded-lg bg-[#373461] px-4 py-2 text-[13px] font-semibold text-white transition hover:bg-[#2a2850] disabled:opacity-50"
          >
            {form.processing ? "Saving…" : form.data.change_type === "new" ? "Publish new version" : "Save changes"}
          </button>
          {changed && (
            <button
              type="button"
              onClick={() => form.setData("clauses", current.clauses.map((c) => ({ ...c })))}
              className="text-[13px] font-semibold text-[#0A1F1C]/50 hover:text-[#0A1F1C]"
            >
              Discard edits
            </button>
          )}
        </div>
      </form>

      {/* Versions on record */}
      <div className="mt-8 max-w-3xl">
        <h2 className="mb-2 text-[14px] font-semibold text-[#0A1F1C]">Versions on record</h2>
        <div className="space-y-2">
          {history.map((h) => (
            <details key={h.id} className="rounded-xl border border-[#0A1F1C]/8 bg-white px-4 py-2.5">
              <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 text-[13px] text-[#0A1F1C]">
                <span>
                  <span className="font-semibold">{h.version}</span>
                  {h.is_current && <span className="ml-2 rounded-full bg-[#0B6E4F]/10 px-2 py-0.5 text-[11px] font-semibold text-[#0B6E4F]">In force</span>}
                  <span className="ml-2 text-[12px] text-[#0A1F1C]/45">
                    {formatDate(h.created_at)}
                    {h.author ? ` · ${h.author}` : ""}
                  </span>
                </span>
                <span className="text-[12px] text-[#0A1F1C]/50">
                  {h.accepted_by} vendor{h.accepted_by === 1 ? "" : "s"} accepted
                </span>
              </summary>
              {h.change_note && <p className="mt-2 text-[12.5px] text-[#0A1F1C]/60">{h.change_note}</p>}
              <div className="mt-3 space-y-3 border-t border-[#0A1F1C]/8 pt-3">
                {h.clauses.map((c, i) => (
                  <div key={i}>
                    <div className="text-[12.5px] font-semibold text-[#0A1F1C]">
                      {i + 1}. {c.title}
                    </div>
                    <p className="mt-0.5 whitespace-pre-line text-[12.5px] leading-relaxed text-[#0A1F1C]/65">{c.body}</p>
                  </div>
                ))}
              </div>
            </details>
          ))}
        </div>
      </div>
    </>
  );
}

Agreement.layout = {
  breadcrumbs: [
    { title: "Vendors", href: "/admin/vendors" },
    { title: "Partnership agreement", href: "/admin/vendor-agreement" },
  ],
};
