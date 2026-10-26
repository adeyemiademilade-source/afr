import React, { useState } from "react";
import { router } from "@inertiajs/react";
import { FilePlus2 } from "lucide-react";

// An open "please send us X" ask, as built by App\Support\DocumentRequests::payloads().
export type DocumentRequestItem = {
  id: number;
  label: string;
  note: string | null;
  created_at: string;
  cancel_url: string;
  // Which filing it's about when a list spans a whole case — null otherwise.
  filing?: string | null;
};

export type RequestFiling = { id: number; label: string };

// 16px on phones keeps iOS Safari from zooming when an input is focused.
const FIELD =
  "w-full rounded-xl border border-[#0A1F1C]/12 bg-white px-3 py-2 text-[16px] text-[#0A1F1C] outline-none transition placeholder:text-[#0A1F1C]/35 focus:border-[#373461]/50 md:py-1.5 md:text-[13px]";

function formatDate(value: string | null): string {
  if (!value) return "—";
  return new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

/**
 * "Please send us X": ask the client for one more document, and see (and
 * cancel) what is still waiting on them. Used by advisors (per filing, or
 * case-wide for the owner) and by admin/staff.
 *
 *   - serviceOrderId: always ask about this one filing;
 *   - filings: let the person choose "whole case" or one of these filings.
 * Leave both out to ask about the record the URL belongs to.
 */
export default function RequestDocumentForm({
  url,
  serviceOrderId,
  filings = [],
  requests,
  title = "Ask the client for a document",
}: {
  url: string;
  serviceOrderId?: number;
  filings?: RequestFiling[];
  requests: DocumentRequestItem[];
  title?: string;
}) {
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [note, setNote] = useState("");
  const [tag, setTag] = useState("");
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  function send(e: React.FormEvent) {
    e.preventDefault();
    if (!label.trim()) return;
    const target = serviceOrderId ? String(serviceOrderId) : tag;

    setBusy(true);
    setErrors({});
    router.post(
      url,
      { label, note: note || null, ...(target ? { service_order_id: target } : {}) },
      {
        preserveScroll: true,
        onSuccess: () => {
          setLabel("");
          setNote("");
          setTag("");
          setOpen(false);
        },
        onError: (errs) => setErrors(errs as Record<string, string>),
        onFinish: () => setBusy(false),
      }
    );
  }

  return (
    <div className="mt-4 border-t border-[#0A1F1C]/8 pt-3">
      {requests.length > 0 && (
        <div className="mb-3 space-y-2">
          <div className="text-[11px] font-medium uppercase tracking-wide text-[#0A1F1C]/40">Waiting on the client</div>
          {requests.map((r) => (
            <div key={r.id} className="flex items-start justify-between gap-2 rounded-xl bg-[#FBF3E1] px-3 py-2">
              <div className="min-w-0">
                <div className="break-words text-[12.5px] font-semibold text-[#8A6D1D]">{r.label}</div>
                {r.filing && <div className="text-[11px] text-[#8A6D1D]/80">For {r.filing}</div>}
                {r.note && <div className="break-words text-[11.5px] text-[#0A1F1C]/60">{r.note}</div>}
                <div className="text-[10.5px] text-[#0A1F1C]/40">Asked {formatDate(r.created_at)}</div>
              </div>
              <button
                type="button"
                onClick={() => router.delete(r.cancel_url, { preserveScroll: true })}
                className="shrink-0 text-[11.5px] font-semibold text-[#B3401F] hover:underline"
              >
                Cancel
              </button>
            </div>
          ))}
        </div>
      )}

      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#373461] hover:underline"
        >
          <FilePlus2 size={13} /> {title}
        </button>
      ) : (
        <form onSubmit={send} className="space-y-2">
          {filings.length > 0 && !serviceOrderId && (
            <select value={tag} onChange={(e) => setTag(e.target.value)} aria-label="What is it for?" className={FIELD}>
              <option value="">For: the whole case</option>
              {filings.map((f) => (
                <option key={f.id} value={f.id}>
                  For: {f.label}
                </option>
              ))}
            </select>
          )}
          <input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            maxLength={160}
            placeholder="What do you need? e.g. Proof of address"
            className={FIELD}
          />
          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={1000}
            placeholder="Optional note for the client"
            className={FIELD}
          />
          {(errors.label || errors.note || errors.service_order_id) && (
            <p className="text-[11.5px] text-[#B3401F]">{errors.label ?? errors.note ?? errors.service_order_id}</p>
          )}
          <div className="flex gap-2">
            <button
              disabled={busy || !label.trim()}
              className="rounded-xl bg-[#373461] px-4 py-2 text-[12.5px] font-semibold text-white disabled:opacity-50 md:py-1.5"
            >
              {busy ? "Sending…" : "Send request"}
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-xl px-3 py-2 text-[12.5px] font-semibold text-[#0A1F1C]/60 hover:bg-[#0A1F1C]/[0.05] md:py-1.5"
            >
              Close
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
