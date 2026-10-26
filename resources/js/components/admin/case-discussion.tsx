import React, { useState } from "react";
import { router } from "@inertiajs/react";
import { Send } from "lucide-react";

// A message as built by App\Support\CaseDiscussion.
export type DiscussionMessage = {
  id: number;
  body: string;
  author_name: string;
  author_role: string | null;
  // True for the viewer's own messages.
  mine: boolean;
  created_at: string;
  // "REF · Service" when the message is about one filing of a case.
  filing: string | null;
};

export type DiscussionFiling = { id: number; label: string };

// 16px on phones keeps iOS Safari from zooming when an input is focused.
const FIELD =
  "w-full rounded-xl border border-[#0A1F1C]/12 bg-white px-3 py-2 text-[16px] text-[#0A1F1C] outline-none transition placeholder:text-[#0A1F1C]/35 focus:border-[#373461]/50 md:py-1.5 md:text-[13px]";

const ROLE_LABELS: Record<string, string> = { admin: "Admin", staff: "Staff", agent: "Advisor" };

function formatStamp(value: string): string {
  return new Date(value).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

/**
 * Internal discussion between admin/staff and the advisors on a case or
 * order — never shown to the client. Pass `filings` on a case page to let the
 * sender tie a message to one filing (default: the whole case).
 */
export default function CaseDiscussion({
  messages,
  postUrl,
  filings = [],
}: {
  messages: DiscussionMessage[];
  postUrl: string;
  filings?: DiscussionFiling[];
}) {
  const [body, setBody] = useState("");
  const [tag, setTag] = useState("");
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  function send(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;

    setBusy(true);
    setErrors({});
    router.post(
      postUrl,
      { body, ...(tag ? { service_order_id: tag } : {}) },
      {
        preserveScroll: true,
        onSuccess: () => {
          setBody("");
          setTag("");
        },
        onError: (errs) => setErrors(errs as Record<string, string>),
        onFinish: () => setBusy(false),
      }
    );
  }

  return (
    <div>
      {messages.length === 0 ? (
        <p className="text-[12.5px] text-[#0A1F1C]/50">No messages yet. This thread is internal — the client never sees it.</p>
      ) : (
        <div className="mb-3 space-y-2">
          {messages.map((m) => (
            <div key={m.id} className={`flex ${m.mine ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[88%] rounded-2xl px-3 py-2 ${m.mine ? "bg-[#373461]/8" : "bg-[#0A1F1C]/4"}`}>
                <div className="flex flex-wrap items-baseline gap-x-2 text-[11px] text-[#0A1F1C]/50">
                  <span className="font-semibold text-[#0A1F1C]/75">{m.mine ? "You" : m.author_name}</span>
                  {m.author_role && ROLE_LABELS[m.author_role] && <span>{ROLE_LABELS[m.author_role]}</span>}
                  <span>{formatStamp(m.created_at)}</span>
                </div>
                {m.filing && <div className="text-[11px] text-[#373461]">On {m.filing}</div>}
                <div className="mt-0.5 whitespace-pre-wrap break-words text-[13px] text-[#0A1F1C]">{m.body}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      <form onSubmit={send} className="space-y-2">
        {filings.length > 0 && (
          <select value={tag} onChange={(e) => setTag(e.target.value)} aria-label="What is it about?" className={FIELD}>
            <option value="">About: the whole case</option>
            {filings.map((f) => (
              <option key={f.id} value={f.id}>
                About: {f.label}
              </option>
            ))}
          </select>
        )}
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={2}
          maxLength={5000}
          placeholder="Write a message…"
          aria-label="Message"
          className={FIELD}
        />
        {(errors.body || errors.service_order_id) && (
          <p className="text-[11.5px] text-[#B3401F]">{errors.body ?? errors.service_order_id}</p>
        )}
        <button
          type="submit"
          disabled={busy || !body.trim()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#373461] px-3 py-1.5 text-[12px] font-semibold text-white disabled:opacity-50"
        >
          <Send size={13} /> Send
        </button>
      </form>
    </div>
  );
}
