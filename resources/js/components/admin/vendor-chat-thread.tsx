import { usePage } from "@inertiajs/react";
import { useState } from "react";
import { route } from "ziggy-js";
import { useEcho } from "@laravel/echo-react";

type ChatMessage = {
  id: number | string;
  body: string;
  sender_id: number;
  sender?: { name: string };
  sender_name?: string;
  created_at: string;
};

function csrfToken() {
  return (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content ?? "";
}

function dateKeyOf(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function dateLabelOf(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  if (dateKeyOf(iso) === dateKeyOf(today.toISOString())) return "Today";
  if (dateKeyOf(iso) === dateKeyOf(yesterday.toISOString())) return "Yesterday";

  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function formatMessageTime(iso: string): string {
  return new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

function groupMessagesByDate(messages: ChatMessage[]) {
  const groups: { dateKey: string; label: string; messages: ChatMessage[] }[] = [];

  for (const m of messages) {
    const key = dateKeyOf(m.created_at);
    const last = groups[groups.length - 1];
    if (last && last.dateKey === key) {
      last.messages.push(m);
    } else {
      groups.push({ dateKey: key, label: dateLabelOf(m.created_at), messages: [m] });
    }
  }

  return groups;
}

/**
 * The message list + composer for one vendor's negotiation thread.
 * Deliberately routing-agnostic — the caller supplies the store URL
 * and Echo channel name, since the same thread is reached from two
 * different sides (staff inbox vs. the vendor's own single-thread
 * page) with different routes but identical UI.
 */
export default function VendorChatThread({
  storeUrl,
  channel,
  initialMessages,
  emptyLabel = "No messages yet — say hello.",
}: {
  storeUrl: string;
  channel: string;
  initialMessages: ChatMessage[];
  emptyLabel?: string;
}) {
  const { auth } = usePage().props as any;
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);

  useEcho(channel, "VendorMessageSent", (e: ChatMessage) => {
    setMessages((prev) => (prev.some((m) => m.id === e.id) ? prev : [...prev, e]));
  });

  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!draft.trim()) return;
    setSending(true);

    const tempId = `temp-${Date.now()}`;
    const optimisticMessage: ChatMessage = {
      id: tempId,
      body: draft,
      sender_id: auth?.user?.id,
      sender: { name: auth?.user?.name ?? "You" },
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticMessage]);
    setDraft("");

    const res = await fetch(storeUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Requested-With": "XMLHttpRequest",
        "X-CSRF-TOKEN": csrfToken(),
      },
      body: JSON.stringify({ body: optimisticMessage.body }),
    });

    const real = await res.json();

    setMessages((prev) => {
      if (prev.some((m) => m.id === real.id)) {
        return prev.filter((m) => m.id !== tempId);
      }
      return prev.map((m) => (m.id === tempId ? real : m));
    });
    setSending(false);
  }

  return (
    <div className="flex flex-col rounded-2xl border border-[#0A1F1C]/8 bg-white">
      <div className="max-h-[calc(100dvh-22rem)] min-h-[220px] flex-1 space-y-2 overflow-y-auto overscroll-contain p-3 sm:max-h-[480px] sm:min-h-[280px] sm:p-4">
        {messages.length === 0 ? (
          <p className="text-[13px] text-[#0A1F1C]/40">{emptyLabel}</p>
        ) : (
          groupMessagesByDate(messages).map((group) => (
            <div key={group.dateKey}>
              <div className="my-2 flex items-center justify-center">
                <span className="rounded-full bg-[#0A1F1C]/[0.05] px-2.5 py-0.5 text-[11px] font-medium text-[#0A1F1C]/50">
                  {group.label}
                </span>
              </div>
              <div className="space-y-2">
                {group.messages.map((m) => {
                  const isMine = m.sender_id === auth?.user?.id;
                  return (
                    <div key={m.id} className={`flex flex-col ${isMine ? "items-end" : "items-start"}`}>
                      {!isMine && (
                        <span className="mb-0.5 px-1 text-[11px] font-semibold text-[#0A1F1C]/40">
                          {m.sender?.name || m.sender_name}
                        </span>
                      )}
                      <div
                        className={`max-w-[88%] break-words rounded-lg px-3 py-1.5 text-[12.5px] sm:max-w-[80%] ${
                          isMine ? "bg-[#373461] text-white" : "bg-[#0A1F1C]/[0.05] text-[#0A1F1C]"
                        }`}
                      >
                        {m.body}
                      </div>
                      <span className="mt-0.5 px-1 text-[10.5px] text-[#0A1F1C]/35">
                        {formatMessageTime(m.created_at)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>

      <form onSubmit={send} className="flex gap-2 border-t border-[#0A1F1C]/8 p-3">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Type a message…"
          className="min-w-0 flex-1 rounded-lg border border-[#0A1F1C]/12 bg-white px-3 py-2 text-base text-[#0A1F1C] outline-none focus:border-[#373461] sm:text-[13.5px]"
        />
        <button disabled={sending} className="rounded-lg bg-[#373461] px-4 py-2 text-[13.5px] font-semibold text-white disabled:opacity-50">
          Send
        </button>
      </form>
    </div>
  );
}
