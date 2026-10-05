import { Head, Link, useForm } from "@inertiajs/react";
import { useEffect, useState } from "react";
import { route } from "ziggy-js";
import { useEcho } from "@laravel/echo-react";
import { useAdvisorHeartbeat } from "@/hooks/use-advisor-heartbeat";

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

export default function GuestShow({ conversation, messages: initial }: { conversation: any; messages: any[] }) {
  useAdvisorHeartbeat();
  const [messages, setMessages] = useState(initial);
  const [unread, setUnread] = useState(0);
  const [closing, setClosing] = useState(false);
  const [closed, setClosed] = useState(conversation.status === "closed");
  const form = useForm({ body: "" });
  const baseTitle = `Chat — ${conversation.name}`;

  useEcho(`guest-chat.${conversation.id}`, "GuestMessageSent", (e: any) => {
    setMessages((prev) => (prev.some((m) => m.id === e.id) ? prev : [...prev, e]));
    if (e.sender_type !== "advisor" && document.hidden) {
      setUnread((n) => n + 1);
    }
  });

  useEffect(() => {
    document.title = unread > 0 ? `(${unread}) ${baseTitle}` : baseTitle;
  }, [unread, baseTitle]);

  useEffect(() => {
    function onVisible() {
      if (!document.hidden) setUnread(0);
    }
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  async function closeSession() {
    if (closed || closing) return;
    if (!window.confirm("Close this chat session? The visitor won't be able to send further messages.")) return;

    setClosing(true);
    try {
      const res = await fetch(route("admin.guest-chat.close", conversation.id), {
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

  function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!form.data.body.trim()) return;
    form.post(route("admin.guest-chat.messages.store", conversation.id), {
      preserveScroll: true,
      onSuccess: () => form.reset(),
    });
  }

  return (
    <>
      <Head title={`Chat — ${conversation.name}`} />

      <div className="mb-3 md:mb-4">
        <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">Chat</h1>
        <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">Conversation with {conversation.name}.</p>
      </div>

      <div className="mb-4">
        <Link href={route("admin.guest-chat.index")} className="text-[13px] font-semibold text-[#0A1F1C]/60 hover:text-[#0A1F1C]">
          ← Back to visitor chats
        </Link>
      </div>

      <div className="flex flex-col rounded-2xl border border-[#0A1F1C]/8 bg-white">
        <div className="flex items-center justify-between border-b border-[#0A1F1C]/8 px-4 py-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[15px] font-semibold text-[#0A1F1C]">{conversation.name}</span>
              {closed && (
                <span className="rounded-full bg-[#0A1F1C]/[0.06] px-2 py-0.5 text-[11px] font-semibold text-[#0A1F1C]/50">
                  Closed
                </span>
              )}
            </div>
            <div className="text-[12px] text-[#0A1F1C]/40">{conversation.email}</div>
          </div>
          {!closed && (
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
            <p className="text-[13px] text-[#0A1F1C]/40">No messages yet.</p>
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
                    const isAdvisor = m.sender_type === "advisor";
                    return (
                      <div key={m.id} className={`flex flex-col ${isAdvisor ? "items-end" : "items-start"}`}>
                        <span className="mb-0.5 px-1 text-[11px] font-semibold text-[#0A1F1C]/40">
                          {isAdvisor ? "You" : conversation.name}
                        </span>
                        <div
                          className={`max-w-[88%] break-words rounded-lg px-3 py-1.5 text-[12.5px] sm:max-w-[80%] ${
                            isAdvisor ? "bg-[#373461] text-white" : "bg-[#0A1F1C]/[0.05] text-[#0A1F1C]"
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

        {closed ? (
          <div className="border-t border-[#0A1F1C]/8 px-4 py-3 text-center text-[12.5px] text-[#0A1F1C]/40">
            This chat session is closed.
          </div>
        ) : (
          <form onSubmit={send} className="flex gap-2 border-t border-[#0A1F1C]/8 p-3">
            <input
              value={form.data.body}
              onChange={(e) => form.setData("body", e.target.value)}
              placeholder="Type a message…"
              className="min-w-0 flex-1 rounded-lg border border-[#0A1F1C]/12 bg-white px-3 py-2 text-base text-[#0A1F1C] outline-none focus:border-[#373461] sm:text-[13.5px]"
            />
            <button disabled={form.processing} className="rounded-lg bg-[#373461] px-3 py-1.5 text-[12.5px] font-semibold text-white md:px-4 md:py-2 md:text-[13.5px] disabled:opacity-50">
              Send
            </button>
          </form>
        )}
      </div>
    </>
  );
}

GuestShow.layout = {
  breadcrumbs: [
    { title: "Guest chat", href: "/admin/guest-chat" },
    { title: "Conversation", href: "#" },
  ],
};
