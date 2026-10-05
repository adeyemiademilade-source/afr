import { useEffect, useRef, useState } from "react";
import { route } from "ziggy-js";
import { useEcho } from "@laravel/echo-react";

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

function groupMessagesByDate(messages: any[]): { dateKey: string; label: string; messages: any[] }[] {
  const groups: { dateKey: string; label: string; messages: any[] }[] = [];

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
 * The vendor's side of the negotiation chat — a persistent floating
 * balloon, mounted in AdminLayout (see that file) so it follows a
 * vendor across every module, not just a dedicated chat page. Deliberately
 * modeled on components/chat-widget.tsx (the client<->advisor equivalent)
 * rather than on admin-chat-widget.tsx, since — like a client — a vendor
 * only ever has ONE thread (with the whole admin/staff team), not a list
 * of threads to pick from.
 */
export default function VendorChatWidget({
  vendor,
  initialMessages,
  selfId,
}: {
  vendor: { id: number; name: string } | null;
  initialMessages: any[];
  selfId: number | undefined;
}) {
  const [messages, setMessages] = useState(initialMessages);
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [firstUnreadId, setFirstUnreadId] = useState<string | number | null>(null);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const dividerRef = useRef<HTMLDivElement>(null);

  useEcho(vendor ? `chat.vendor.${vendor.id}` : "", "VendorMessageSent", (e: any) => {
    setMessages((prev) => (prev.some((m) => m.id === e.id) ? prev : [...prev, e]));
    const isSelf = (e.sender?.id ?? e.sender_id) === selfId;
    if (!isSelf && !open) {
      setUnread((n) => n + 1);
      setFirstUnreadId((id) => id ?? e.id);
    }
  });

  useEffect(() => {
    if (open) {
      setUnread(0);
    } else {
      setFirstUnreadId(null);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    if (dividerRef.current) {
      dividerRef.current.scrollIntoView({ block: "start" });
    } else {
      messagesEndRef.current?.scrollIntoView({ block: "end" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!draft.trim() || sending) return;
    setSending(true);

    const tempId = `temp-${Date.now()}`;
    const optimisticMessage = {
      id: tempId,
      body: draft,
      sender_id: selfId,
      sender: { id: selfId, name: "You" },
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticMessage]);
    setDraft("");

    const res = await fetch(route("admin.vendor.messages.store"), {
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

  if (!vendor) return null;

  return (
    <div className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] right-4 z-50 flex flex-col items-end sm:bottom-6 sm:right-6" style={{ colorScheme: "light" }}>
      {open && (
        <div className="mb-3 flex h-[480px] w-[340px] flex-col overflow-hidden rounded-2xl max-sm:fixed max-sm:inset-x-3 max-sm:bottom-[calc(4.75rem+env(safe-area-inset-bottom))] max-sm:mb-0 max-sm:h-[min(72dvh,520px)] max-sm:w-auto border border-[#0A1F1C]/8 bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-[#0A1F1C]/8 px-4 py-3">
            <div className="text-[14px] font-semibold text-[#0A1F1C]">Admin Team</div>
            <button
              onClick={() => setOpen(false)}
              aria-label="Close chat"
              className="flex h-6 w-6 items-center justify-center rounded-full text-[#0A1F1C]/40 hover:bg-[#0A1F1C]/[0.06] hover:text-[#0A1F1C]"
            >
              ✕
            </button>
          </div>

          <div className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain p-3 sm:p-4">
            {messages.length === 0 ? (
              <p className="text-[13px] text-[#0A1F1C]/40">
                No messages yet — reach out with any questions about a job or invoice.
              </p>
            ) : (
              groupMessagesByDate(messages).map((group) => (
                <div key={group.dateKey}>
                  <div className="my-2 flex items-center justify-center">
                    <span className="rounded-full bg-[#0A1F1C]/[0.05] px-2.5 py-0.5 text-[11px] font-medium text-[#0A1F1C]/50">
                      {group.label}
                    </span>
                  </div>
                  <div className="space-y-2">
                    {group.messages.map((m: any) => {
                      const isSelf = (m.sender?.id ?? m.sender_id) === selfId;
                      return (
                        <div key={m.id}>
                          {m.id === firstUnreadId && (
                            <div ref={dividerRef} className="my-2 flex items-center gap-2">
                              <div className="h-px flex-1 bg-[#DC2626]/25" />
                              <span className="text-[10.5px] font-semibold uppercase tracking-wide text-[#DC2626]">
                                New
                              </span>
                              <div className="h-px flex-1 bg-[#DC2626]/25" />
                            </div>
                          )}
                          <div className={`flex flex-col ${isSelf ? "items-end" : "items-start"}`}>
                            <div
                              className={`max-w-[85%] break-words rounded-2xl px-3.5 py-2 text-[13px] sm:max-w-[75%] ${
                                isSelf
                                  ? "rounded-br-sm bg-[#373461] text-white"
                                  : "rounded-bl-sm bg-[#0A1F1C]/[0.05] text-[#0A1F1C]"
                              }`}
                            >
                              {!isSelf && (
                                <div className="mb-0.5 text-[11.5px] font-semibold text-[#0A1F1C]/50">
                                  {m.sender?.name || m.sender_name}
                                </div>
                              )}
                              <div>{m.body}</div>
                            </div>
                            <span className="mt-0.5 px-1 text-[10.5px] text-[#0A1F1C]/35">
                              {formatMessageTime(m.created_at)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
            <div ref={messagesEndRef} />
          </div>

          <form onSubmit={send} className="flex gap-2 border-t border-[#0A1F1C]/8 p-3">
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Type a message…"
              className="flex-1 rounded-lg border border-[#0A1F1C]/12 bg-white min-w-0 px-3 py-2 text-base text-[#0A1F1C] outline-none focus:border-[#373461] sm:text-[13.5px]"
            />
            <button disabled={sending} className="shrink-0 rounded-lg bg-[#373461] px-4 py-2 text-[13.5px] font-semibold text-white disabled:opacity-50">
              Send
            </button>
          </form>
        </div>
      )}

      <button
        onClick={() => setOpen((o) => !o)}
        aria-label={open ? "Close chat" : "Open chat"}
        className="relative flex h-12 w-12 items-center justify-center rounded-full sm:h-14 sm:w-14 bg-[#373461] text-white shadow-lg transition-transform hover:scale-105"
      >
        {open ? (
          <span className="text-[20px]">✕</span>
        ) : (
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-6 w-6">
            <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
          </svg>
        )}
        {!open && unread > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#DC2626] px-1 text-[11px] font-semibold text-white">
            {unread}
          </span>
        )}
      </button>
    </div>
  );
}
