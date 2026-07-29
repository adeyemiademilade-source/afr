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

export default function ChatWidget({
  client,
  advisor,
  initialMessages,
  selfId,
}: {
  client: any;
  advisor: any;
  initialMessages: any[];
  selfId: number | undefined;
}) {
  const [messages, setMessages] = useState(initialMessages);
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [firstUnreadId, setFirstUnreadId] = useState<string | number | null>(null);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [advisorTyping, setAdvisorTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const dividerRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTypingSentRef = useRef(0);

  useEcho(`chat.client.${client.id}`, "MessageSent", (e: any) => {
    setMessages((prev) => (prev.some((m) => m.id === e.id) ? prev : [...prev, e]));
    const isSelf = (e.sender?.id ?? e.sender_id) === selfId;
    if (!isSelf && !open) {
      setUnread((n) => n + 1);
      setFirstUnreadId((id) => id ?? e.id); // keep the earliest one as the divider anchor
    }
    if (!isSelf) setAdvisorTyping(false); // a real message arrived, stop showing "typing…"
  });

  // Listen for the advisor's whisper on the same private channel — no
  // server round-trip needed since both sides are authenticated here.
  useEffect(() => {
    const echo = (window as any).Echo;
    if (!echo) return;
    const channel = echo.private(`chat.client.${client.id}`);
    channel.listenForWhisper("typing", () => {
      setAdvisorTyping(true);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => setAdvisorTyping(false), 3000);
    });
    return () => {
      channel.stopListeningForWhisper("typing");
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    };
  }, [client.id]);

  function notifyTyping() {
    const echo = (window as any).Echo;
    if (!echo) return;
    const now = Date.now();
    if (now - lastTypingSentRef.current < 2000) return; // throttle
    lastTypingSentRef.current = now;
    echo.private(`chat.client.${client.id}`).whisper("typing", { user: selfId });
  }

  useEffect(() => {
    if (open) {
      setUnread(0); // opening — clear the badge, keep the divider so they can see what's new
    } else {
      setFirstUnreadId(null); // closing — reset, so the next arrival starts a fresh divider
    }
  }, [open]);

  // Panel just opened: jump straight to the "new messages" divider if there
  // is one, so unread replies aren't buried above the fold. Otherwise land
  // at the bottom as before.
  useEffect(() => {
    if (!open) return;
    if (dividerRef.current) {
      dividerRef.current.scrollIntoView({ block: "start" });
    } else {
      messagesEndRef.current?.scrollIntoView({ block: "end" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // While the panel stays open, keep auto-scrolling to the bottom as new
  // messages arrive (sending, or the advisor replying).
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

    const res = await fetch(route("portal.advisor.messages.store"), {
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

  if (!advisor) return null;

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end" style={{ colorScheme: "light" }}>
      {open && (
        <div className="mb-3 flex h-[480px] w-[340px] flex-col overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-[#0A1F1C]/8 px-4 py-3">
            <div className="text-[14px] font-semibold text-[#0A1F1C]">{advisor.name}</div>
            <button
              onClick={() => setOpen(false)}
              aria-label="Close chat"
              className="flex h-6 w-6 items-center justify-center rounded-full text-[#0A1F1C]/40 hover:bg-[#0A1F1C]/[0.06] hover:text-[#0A1F1C]"
            >
              ✕
            </button>
          </div>

          <div className="flex-1 space-y-2 overflow-y-auto p-4">
            {groupMessagesByDate(messages).map((group) => (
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
                            className={`max-w-[75%] rounded-2xl px-3.5 py-2 text-[13px] ${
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
            ))}
            <div ref={messagesEndRef} />
          </div>

          {advisorTyping && (
            <div className="px-4 pb-1 text-[11.5px] italic text-[#0A1F1C]/40">
              {advisor.name} is typing…
            </div>
          )}

          <form onSubmit={send} className="flex gap-2 border-t border-[#0A1F1C]/8 p-3">
            <input
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                notifyTyping();
              }}
              placeholder="Type a message…"
              className="flex-1 rounded-lg border border-[#0A1F1C]/12 bg-white px-3 py-2 text-[13.5px] text-[#0A1F1C] outline-none focus:border-[#373461]"
            />
            <button disabled={sending} className="rounded-lg bg-[#373461] px-4 py-2 text-[13.5px] font-semibold text-white disabled:opacity-50">
              Send
            </button>
          </form>
        </div>
      )}

      <button
        onClick={() => setOpen((o) => !o)}
        aria-label={open ? "Close chat" : "Open chat"}
        className="relative flex h-14 w-14 items-center justify-center rounded-full bg-[#373461] text-white shadow-lg transition-transform hover:scale-105"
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