import { Head, Link, usePage, router } from "@inertiajs/react";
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

export default function Show({ client, messages: initialMessages }: { client: any; messages: any[] }) {
  const { auth } = usePage().props as any;
  const [messages, setMessages] = useState(initialMessages);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [closing, setClosing] = useState(false);
  const [closed, setClosed] = useState(Boolean(client.chat_closed_at));
  const [clientTyping, setClientTyping] = useState(false);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTypingSentRef = useRef(0);

  useEcho(`chat.client.${client.id}`, "MessageSent", (e: any) => {
    setMessages((prev) => (prev.some((m) => m.id === e.id) ? prev : [...prev, e]));
    if (e.sender_id !== auth?.user?.id) setClientTyping(false); // a real message arrived
  });

  // Listen for the client's whisper on the same private channel.
  useEffect(() => {
    const echo = (window as any).Echo;
    if (!echo) return;
    const channel = echo.private(`chat.client.${client.id}`);
    channel.listenForWhisper("typing", () => {
      setClientTyping(true);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => setClientTyping(false), 3000);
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
    echo.private(`chat.client.${client.id}`).whisper("typing", { user: auth?.user?.id });
  }

  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!draft.trim() || closed) return;
    setSending(true);

    const tempId = `temp-${Date.now()}`;
    const optimisticMessage = {
      id: tempId,
      body: draft,
      sender_id: auth?.user?.id,
      sender: { name: auth?.user?.name ?? "You" },
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticMessage]);
    setDraft("");

    const res = await fetch(route("admin.advisor-chat.messages.store", client.id), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Requested-With": "XMLHttpRequest",
        "X-CSRF-TOKEN": csrfToken(),
      },
      body: JSON.stringify({ body: optimisticMessage.body }),
    });

    if (res.status === 423) {
      // Closed from another tab/device — drop the optimistic bubble.
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      setClosed(true);
      setSending(false);
      return;
    }

    const real = await res.json();

    setMessages((prev) => {
      if (prev.some((m) => m.id === real.id)) {
        return prev.filter((m) => m.id !== tempId);
      }
      return prev.map((m) => (m.id === tempId ? real : m));
    });
    setSending(false);
  }

  async function closeSession() {
    if (closed || closing) return;
    if (!window.confirm("Close this chat session? The client won't be able to send further messages.")) return;

    setClosing(true);
    try {
      const res = await fetch(`/admin/advisor-chat/${client.id}/close`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "XMLHttpRequest",
          "X-CSRF-TOKEN": csrfToken(),
        },
      });
      if (!res.ok) throw new Error("Failed to close session");
      setClosed(true);
    } catch (err) {
      console.error("Could not close chat session:", err);
    } finally {
      setClosing(false);
    }
  }

  async function reopenSession() {
    if (!closed || closing) return;
    setClosing(true);
    try {
      const res = await fetch(`/admin/advisor-chat/${client.id}/reopen`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "XMLHttpRequest",
          "X-CSRF-TOKEN": csrfToken(),
        },
      });
      if (!res.ok) throw new Error("Failed to reopen session");
      setClosed(false);
    } catch (err) {
      console.error("Could not reopen chat session:", err);
    } finally {
      setClosing(false);
    }
  }

  return (
    <>
      <Head title={`Chat — ${client.name}`} />

      <div className="mb-3 md:mb-4">
        <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">Chat</h1>
        <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">Conversation with {client.name}.</p>
      </div>

      <div className="mb-4">
        <Link href={route("admin.advisor-chat.index")} className="text-[13px] font-semibold text-[#0A1F1C]/60 hover:text-[#0A1F1C]">
          ← Back to conversations
        </Link>
      </div>

      <div className="flex flex-col rounded-2xl border border-[#0A1F1C]/8 bg-white">
        <div className="flex items-center justify-between border-b border-[#0A1F1C]/8 px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="text-[15px] font-semibold text-[#0A1F1C]">{client.name}</span>
            {closed && (
              <span className="rounded-full bg-[#0A1F1C]/[0.06] px-2 py-0.5 text-[11px] font-semibold text-[#0A1F1C]/50">
                Closed
              </span>
            )}
          </div>
          {closed ? (
            <button
              onClick={reopenSession}
              disabled={closing}
              className="rounded-lg border border-[#0A1F1C]/12 px-3 py-1.5 text-[12.5px] font-semibold text-[#0A1F1C]/70 transition hover:bg-[#0A1F1C]/[0.04] disabled:opacity-50"
            >
              {closing ? "Reopening…" : "Reopen session"}
            </button>
          ) : (
            <button
              onClick={closeSession}
              disabled={closing}
              className="rounded-lg border border-[#0A1F1C]/12 px-3 py-1.5 text-[12.5px] font-semibold text-[#0A1F1C]/70 transition hover:bg-[#0A1F1C]/[0.04] disabled:opacity-50"
            >
              {closing ? "Closing…" : "Close session"}
            </button>
          )}
        </div>

        <div className="max-h-[calc(100dvh-22rem)] min-h-[220px] flex-1 space-y-2 overflow-y-auto overscroll-contain p-3 sm:max-h-[480px] sm:min-h-[280px] sm:p-4">
          {messages.length === 0 ? (
            <p className="text-[13px] text-[#0A1F1C]/40">No messages yet — say hello.</p>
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

        {clientTyping && !closed && (
          <div className="px-4 pb-1 text-[11.5px] italic text-[#0A1F1C]/40">
            {client.name} is typing…
          </div>
        )}

        {closed ? (
          <div className="border-t border-[#0A1F1C]/8 px-4 py-3 text-center text-[12.5px] text-[#0A1F1C]/40">
            This chat session is closed.
          </div>
        ) : (
          <form onSubmit={send} className="flex gap-2 border-t border-[#0A1F1C]/8 p-3">
            <input
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                notifyTyping();
              }}
              placeholder="Type a message…"
              className="min-w-0 flex-1 rounded-lg border border-[#0A1F1C]/12 bg-white px-3 py-2 text-base text-[#0A1F1C] outline-none focus:border-[#373461] sm:text-[13.5px]"
            />
            <button disabled={sending} className="rounded-lg bg-[#373461] px-3 py-1.5 text-[12.5px] font-semibold text-white md:px-4 md:py-2 md:text-[13.5px] disabled:opacity-50">
              Send
            </button>
          </form>
        )}
      </div>
    </>
  );
}

Show.layout = {
  breadcrumbs: [
    { title: "Chat", href: "/admin/advisor-chat" },
    { title: "Conversation", href: "#" },
  ],
};
