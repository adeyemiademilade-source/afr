import { useForm } from "@inertiajs/react";
import { FileText, Loader2, Paperclip, Send, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import StatusBadge from "@/components/admin/status-badge";

export type TicketAttachmentItem = {
  id: number;
  name: string;
  size: number;
  mime: string | null;
  url: string;
};

// Mirrors App\Support\Tickets::messages().
export type TicketMessageItem = {
  id: number;
  body: string;
  created_at: string;
  author: string;
  is_staff: boolean;
  is_mine: boolean;
  attachments: TicketAttachmentItem[];
};

// Keep in step with Tickets::MAX_ATTACHMENTS / MAX_ATTACHMENT_KB on the server.
export const MAX_FILES = 5;
export const MAX_FILE_MB = 5;
const ACCEPT = ".pdf,.jpg,.jpeg,.png,.doc,.docx,.xls,.xlsx,.txt";

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// Mirrors App\Support\Tickets::row().
export type TicketRow = {
  id: number;
  reference: string;
  subject: string;
  status: string;
  status_label: string;
  priority: string;
  priority_label: string;
  department: string | null;
  department_id: number;
  assignee: string | null;
  assigned_to: number | null;
  client: { id: number; name: string; reference: string; email?: string | null; phone?: string | null } | null;
  last_message_at: string | null;
  last_message_by: "client" | "staff" | null;
  created_at: string;
  closed: boolean;
};

type Tone = "green" | "gold" | "red" | "gray" | "blue";

const STATUS_TONE: Record<string, Tone> = {
  open: "blue",
  in_progress: "gold",
  awaiting_client: "gold",
  resolved: "green",
  closed: "gray",
};

const PRIORITY_TONE: Record<string, Tone> = {
  low: "gray",
  normal: "gray",
  high: "gold",
  urgent: "red",
};

export function TicketStatusBadge({ status, label }: { status: string; label: string }) {
  return <StatusBadge label={label} tone={STATUS_TONE[status] ?? "gray"} />;
}

export function TicketPriorityBadge({ priority, label }: { priority: string; label: string }) {
  return <StatusBadge label={label} tone={PRIORITY_TONE[priority] ?? "gray"} />;
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function initials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

/**
 * The conversation on a ticket — the same thread for the client and the
 * department. Your own messages sit on the right; the other side's on the
 * left, with a "Support team" / "Client" tag so it's clear who is who.
 */
export function TicketThread({ messages, otherLabel }: { messages: TicketMessageItem[]; otherLabel: string }) {
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [messages.length]);

  return (
    <div className="space-y-4">
      {messages.map((m) => (
        <div key={m.id} className={`flex gap-2.5 ${m.is_mine ? "flex-row-reverse" : ""}`}>
          <span
            aria-hidden="true"
            className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${
              m.is_staff ? "bg-[#373461] text-white" : "bg-[#0A1F1C]/8 text-[#0A1F1C]/70"
            }`}
          >
            {initials(m.author)}
          </span>
          <div className={`max-w-[85%] md:max-w-[75%] ${m.is_mine ? "items-end text-right" : ""}`}>
            <p className="mb-1 text-[11.5px] text-[#0A1F1C]/45">
              <span className="font-semibold text-[#0A1F1C]/70">{m.is_mine ? "You" : m.author}</span>
              {!m.is_mine && <span> · {otherLabel}</span>}
              <span> · {formatDateTime(m.created_at)}</span>
            </p>
            <div
              className={`whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2.5 text-left text-[13.5px] leading-relaxed ${
                m.is_mine ? "rounded-tr-sm bg-[#373461] text-white" : "rounded-tl-sm bg-[#0A1F1C]/[0.045] text-[#0A1F1C]"
              }`}
            >
              {m.body}
            </div>
            {m.attachments?.length > 0 && (
              <ul className={`mt-1.5 flex flex-wrap gap-1.5 ${m.is_mine ? "justify-end" : ""}`}>
                {m.attachments.map((a) => (
                  <li key={a.id}>
                    <a
                      href={a.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex max-w-[240px] items-center gap-1.5 rounded-lg border border-[#0A1F1C]/10 bg-white px-2.5 py-1.5 text-[12px] text-[#373461] hover:border-[#373461]/40"
                    >
                      <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{a.name}</span>
                      <span className="shrink-0 text-[#0A1F1C]/40">{formatSize(a.size)}</span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      ))}
      <div ref={endRef} />
    </div>
  );
}

/**
 * "Attach files" button and the list of what's been picked, with the same
 * limits the server enforces (so people hear about a problem before the
 * upload, not after).
 */
export function AttachmentPicker({
  files,
  onChange,
  error,
}: {
  files: File[];
  onChange: (files: File[]) => void;
  error?: string | null;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  const add = (picked: FileList | null) => {
    if (!picked) return;
    const next = [...files];
    let problem: string | null = null;

    for (const f of Array.from(picked)) {
      if (next.length >= MAX_FILES) {
        problem = `You can attach up to ${MAX_FILES} files.`;
        break;
      }
      if (f.size > MAX_FILE_MB * 1024 * 1024) {
        problem = `${f.name} is larger than ${MAX_FILE_MB} MB.`;
        continue;
      }
      next.push(f);
    }

    setLocalError(problem);
    onChange(next);
    if (inputRef.current) inputRef.current.value = "";
  };

  const shown = localError ?? error;

  return (
    <div>
      <input ref={inputRef} type="file" multiple accept={ACCEPT} className="hidden" onChange={(e) => add(e.target.files)} />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={files.length >= MAX_FILES}
        className="inline-flex items-center gap-1.5 rounded-lg border border-[#0A1F1C]/12 bg-white px-2.5 py-1.5 text-[12.5px] font-semibold text-[#373461] disabled:opacity-50"
      >
        <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />
        Attach files
      </button>
      <span className="ml-2 text-[11.5px] text-[#0A1F1C]/40">
        PDF, images, Word, Excel or text · up to {MAX_FILES} files, {MAX_FILE_MB} MB each
      </span>

      {files.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {files.map((f, i) => (
            <li
              key={`${f.name}-${i}`}
              className="inline-flex max-w-[260px] items-center gap-1.5 rounded-lg bg-[#0A1F1C]/[0.05] px-2.5 py-1 text-[12px] text-[#0A1F1C]/75"
            >
              <span className="truncate">{f.name}</span>
              <span className="shrink-0 text-[#0A1F1C]/40">{formatSize(f.size)}</span>
              <button
                type="button"
                onClick={() => onChange(files.filter((_, idx) => idx !== i))}
                aria-label={`Remove ${f.name}`}
                className="shrink-0 text-[#0A1F1C]/40 hover:text-[#B3401F]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {shown && <p className="mt-1 text-[12px] text-[#B3401F]">{shown}</p>}
    </div>
  );
}

/** The first validation message about the attached files, if the server sent any. */
export function attachmentError(errors: Record<string, string>): string | null {
  const key = Object.keys(errors).find((k) => k === "attachments" || k.startsWith("attachments."));
  return key ? errors[key] : null;
}

/**
 * The reply box under a thread. `action` is the POST endpoint (client or
 * admin); the server emails the other side.
 */
export function TicketReplyBox({
  action,
  placeholder = "Write your reply…",
  note,
}: {
  action: string;
  placeholder?: string;
  note?: string;
}) {
  const form = useForm<{ body: string; attachments: File[] }>({ body: "", attachments: [] });

  const submit = () => {
    if (!form.data.body.trim() || form.processing) return;
    form.post(action, {
      preserveScroll: true,
      forceFormData: true,
      onSuccess: () => form.reset(),
    });
  };

  return (
    <div className="rounded-2xl border border-[#0A1F1C]/10 bg-white p-3">
      <textarea
        value={form.data.body}
        onChange={(e) => form.setData("body", e.target.value)}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
            e.preventDefault();
            submit();
          }
        }}
        rows={4}
        maxLength={5000}
        placeholder={placeholder}
        aria-label="Reply"
        className="w-full resize-y rounded-xl border border-[#0A1F1C]/12 bg-white px-3 py-2 text-[13.5px] text-[#0A1F1C] focus:border-[#373461] focus:outline-none focus:ring-1 focus:ring-[#373461]/20"
      />
      {form.errors.body && <p className="mt-1 text-[12px] text-[#B3401F]">{form.errors.body}</p>}

      <div className="mt-2">
        <AttachmentPicker
          files={form.data.attachments}
          onChange={(files) => form.setData("attachments", files)}
          error={attachmentError(form.errors as Record<string, string>)}
        />
      </div>

      <div className="mt-2 flex items-center justify-between gap-3">
        <p className="text-[11.5px] text-[#0A1F1C]/45">{note ?? "Your reply is also sent by email."}</p>
        <button
          type="button"
          onClick={submit}
          disabled={form.processing || !form.data.body.trim()}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#373461] px-4 py-2 text-[13px] font-semibold text-white disabled:opacity-50"
        >
          {form.processing ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Send className="h-4 w-4" aria-hidden="true" />}
          <span>Send reply</span>
        </button>
      </div>
    </div>
  );
}
