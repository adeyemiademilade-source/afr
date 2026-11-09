import { useForm } from "@inertiajs/react";
import type { FormEvent } from "react";
import { route } from "ziggy-js";

// Mirrors App\Support\OrderComments::threadsForAdmin().
export interface CommentThreadData {
  target_type: "answer" | "document";
  target_key: string;
  label: string;
  comments: { id: number; body: string; created_at: string; author: string; is_staff: boolean }[];
}

function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const yy = String(date.getFullYear()).slice(-2);
  return `${dd}/${mm}/${yy}`;
}

/**
 * The threads the client started on an order's documents and answers,
 * each with a reply box. Staff only reply — a thread exists because the
 * client raised it (Admin\OrderCommentController). Shared by the admin
 * service-order page and the admin engagement (package order) page;
 * `postRoute` is the named reply endpoint for the order being viewed.
 * Pages that can't rely on the Ziggy route list (the advisor's My Cases)
 * pass the finished `postUrl` instead.
 */
export default function ClientCommentsPanel({
  orderId,
  postRoute,
  postUrl,
  threads,
}: {
  orderId?: number;
  postRoute?: string;
  postUrl?: string;
  threads: CommentThreadData[];
}) {
  if (threads.length === 0) return null;

  return (
    <div className="mb-6 border-t border-[#0A1F1C]/8 pt-6">
      <div className="mb-3 text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">Client comments</div>
      <div className="space-y-3">
        {threads.map((thread) => (
          <ThreadReply
            key={`${thread.target_type}:${thread.target_key}`}
            orderId={orderId}
            postRoute={postRoute}
            postUrl={postUrl}
            thread={thread}
          />
        ))}
      </div>
    </div>
  );
}

function ThreadReply({
  orderId,
  postRoute,
  postUrl,
  thread,
}: {
  orderId?: number;
  postRoute?: string;
  postUrl?: string;
  thread: CommentThreadData;
}) {
  const form = useForm({ target_type: thread.target_type, target_key: thread.target_key, body: "" });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    form.post(postUrl ?? route(postRoute as string, orderId), {
      preserveScroll: true,
      onSuccess: () => form.reset("body"),
    });
  };

  return (
    <div className="rounded-xl border border-[#0A1F1C]/8 p-3">
      <div className="mb-2 text-[13px] font-semibold text-[#0A1F1C]">
        {thread.label}
        <span className="ml-2 text-[11px] font-normal uppercase tracking-wide text-[#0A1F1C]/40">
          {thread.target_type === "document" ? "Document" : "Response"}
        </span>
      </div>

      <div className="space-y-2">
        {thread.comments.map((c) => (
          <div
            key={c.id}
            className={`rounded-lg px-3 py-2 text-[13px] ${c.is_staff ? "bg-[#373461]/[0.06]" : "bg-[#0A1F1C]/[0.03]"}`}
          >
            <div className="flex items-center justify-between text-[11px] text-[#0A1F1C]/50">
              <span className="font-semibold text-[#0A1F1C]/80">
                {c.author}
                {c.is_staff ? " (team)" : " (client)"}
              </span>
              <span>{formatDate(c.created_at)}</span>
            </div>
            <p className="mt-1 whitespace-pre-line break-words text-[#0A1F1C]/85">{c.body}</p>
          </div>
        ))}
      </div>

      <form onSubmit={submit} className="mt-2">
        <textarea
          value={form.data.body}
          onChange={(e) => form.setData("body", e.target.value)}
          rows={2}
          maxLength={2000}
          placeholder="Reply to the client…"
          className="w-full rounded-lg border border-[#0A1F1C]/15 px-3 py-2 text-[13px] outline-none focus:border-[#373461]"
        />
        {form.errors.body && <div className="mt-1 text-[12px] text-[#B3401F]">{form.errors.body}</div>}
        <button
          type="submit"
          disabled={form.processing || form.data.body.trim() === ""}
          className="mt-1 rounded-lg bg-[#373461] px-3 py-1.5 text-[12.5px] font-semibold text-white disabled:opacity-50"
        >
          {form.processing ? "Posting…" : "Reply"}
        </button>
      </form>
    </div>
  );
}