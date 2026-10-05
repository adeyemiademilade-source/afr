import { useEffect, useState, useRef } from "react";
import { useEchoPublic } from "@laravel/echo-react";
import BookCallModal from "@/components/ui/book-call-modal";

const STORAGE_KEY = "guest_chat_session";
const FAQ_URL = "/faq"; // adjust to your actual FAQ route

function GuestChannelListener({
  conversationId,
  onMessage,
  onTyping,
}: {
  conversationId: number;
  onMessage: (message: any) => void;
  onTyping: (payload: any) => void;
}) {
  useEchoPublic(`guest-chat.${conversationId}`, "GuestMessageSent", onMessage);
  useEchoPublic(`guest-chat.${conversationId}`, "GuestTyping", onTyping);
  return null;
}

interface Session {
  conversation_id: number;
  visitor_token: string;
}

function csrfToken(): string {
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

export default function GuestChatWidget() {
  const [online, setOnline] = useState<boolean | null>(null); // null = not checked yet
  const [open, setOpen] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [unread, setUnread] = useState(0);
  const [firstUnreadId, setFirstUnreadId] = useState<string | number | null>(null);
  const [form, setForm] = useState({ name: "", email: "", body: "" });
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [advisorTyping, setAdvisorTyping] = useState(false);
  const [bookCallOpen, setBookCallOpen] = useState(false);
  const openRef = useRef(open);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTypingSentRef = useRef(0);
  useEffect(() => {
    openRef.current = open;
  }, [open]);

  function handleTypingEvent(payload: any) {
    if (payload.sender_type === "visitor") return; // ignore our own echoed pings
    setAdvisorTyping(true);
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => setAdvisorTyping(false), 3000);
  }

  function notifyTyping() {
    if (!session) return;
    const now = Date.now();
    if (now - lastTypingSentRef.current < 2000) return; // throttle
    lastTypingSentRef.current = now;
    fetch(`/guest-chat/${session.conversation_id}/typing`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Requested-With": "XMLHttpRequest",
        "X-CSRF-TOKEN": csrfToken(),
        "X-Visitor-Token": session.visitor_token,
      },
    }).catch(() => {});
  }

  // Restore session & check system availability on mount
  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      try {
        const parsed: Session = JSON.parse(stored);
        setSession(parsed);
        fetch(`/guest-chat/${parsed.conversation_id}`, {
          headers: { "X-Visitor-Token": parsed.visitor_token },
        })
          .then((r) => {
            if (!r.ok) throw new Error("Invalid session");
            return r.json();
          })
          .then((data) => setMessages(data.messages || []))
          .catch(() => {
            localStorage.removeItem(STORAGE_KEY);
            setSession(null);
          });
      } catch {
        localStorage.removeItem(STORAGE_KEY);
      }
    }

    const checkAvailability = () => {
      fetch("/guest-chat/availability")
        .then((r) => {
          if (!r.ok) {
            console.error(`Availability check failed: HTTP ${r.status}`);
          }
          return r.json();
        })
        .then((data) => {
          console.debug("Availability response:", data);
          setOnline(Boolean(data.online));
        })
        .catch((err) => {
          console.error("Availability check errored:", err);
          setOnline(false);
        });
    };

    checkAvailability();
    const interval = setInterval(checkAvailability, 20000);
    return () => clearInterval(interval);
  }, []);

  function handleIncomingMessage(e: any) {
    setMessages((prev) => (prev.some((m) => m.id === e.id) ? prev : [...prev, e]));
    if (!openRef.current && e.sender_type !== "visitor") {
      setUnread((u) => u + 1);
      setFirstUnreadId((id) => id ?? e.id); // keep the earliest one as the divider anchor
    }
  }

  function togglePanel() {
    setOpen((o) => {
      if (!o) {
        setUnread(0); // opening — clear the badge, keep the divider so they can see what's new
      } else {
        setFirstUnreadId(null); // closing — reset, so the next arrival starts a fresh divider
      }
      return !o;
    });
  }

  async function startConversation(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name || !form.email || !form.body || sending) return;
    setSending(true);

    try {
      const res = await fetch("/guest-chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "XMLHttpRequest",
          "X-CSRF-TOKEN": csrfToken(),
        },
        body: JSON.stringify(form),
      });

      if (!res.ok) throw new Error("Failed to start session");

      const data = await res.json();
      const newSession: Session = {
        conversation_id: data.conversation_id,
        visitor_token: data.visitor_token,
      };

      localStorage.setItem(STORAGE_KEY, JSON.stringify(newSession));
      setSession(newSession);
      setMessages(data.messages || []);
    } catch (err) {
      console.error("Could not start conversation:", err);
    } finally {
      setSending(false);
    }
  }

  async function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.trim() || !session || sending) return;

    const currentDraft = draft.trim();
    setSending(true);
    setDraft("");

    const tempId = `temp-${Date.now()}`;
    const optimisticMessage = {
      id: tempId,
      body: currentDraft,
      sender_type: "visitor",
      created_at: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, optimisticMessage]);

    try {
      const res = await fetch(`/guest-chat/${session.conversation_id}/messages`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "XMLHttpRequest",
          "X-Visitor-Token": session.visitor_token,
          "X-CSRF-TOKEN": csrfToken(),
        },
        body: JSON.stringify({ body: currentDraft }),
      });

      if (!res.ok) throw new Error("Message failed to send");

      const real = await res.json();

      setMessages((prev) => {
        // Swap temp with actual server message or clear placeholder if Echo got it first
        if (prev.some((m) => m.id === real.id)) {
          return prev.filter((m) => m.id !== tempId);
        }
        return prev.map((m) => (m.id === tempId ? real : m));
      });
    } catch (err) {
      console.error("Failed to send message:", err);
      // Revert optimism if payload failed
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      setDraft(currentDraft);
    } finally {
      setSending(false);
    }
  }

  // Mobile launcher is 44px (sm+: 56px). bottom-[7px] on mobile; bottom-5
  // (20px) on sm+ is unchanged.
  // Note: this moves the mobile launcher's centre to 29.5px from the bottom
  // edge, so it's no longer level with ScrollMeter's back-to-top button
  // (fixed at a 48px centre, bottom: 24px in scroll-meter.jsx) on mobile —
  // only sm+ still lines up. Say the word if you'd like that re-synced.
  //
  // z-index: the closed launcher stays at z-50 (below the header, cookie
  // banner and mobile nav). Once the chat box is open it is lifted to z-[75]
  // so it floats above the sticky header (z-[70] in header-3.jsx) instead of
  // sliding underneath it, while staying below the z-[80] modals/dropdowns.
  return (
    <div
      className={`fixed bottom-[7px] right-5 sm:bottom-5 ${open ? "z-[75]" : "z-50"}`}
      style={{ colorScheme: "light" }}
    >
      {session && (
        <GuestChannelListener
          conversationId={session.conversation_id}
          onMessage={handleIncomingMessage}
          onTyping={handleTypingEvent}
        />
      )}

      {!open ? (
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => setBookCallOpen(true)}
            className="rounded-full bg-white px-2.5 py-1 text-[11.5px] sm:px-3 sm:py-1.5 sm:text-[12.5px] font-semibold text-[#0A1F1C] shadow-lg transition hover:bg-white/90"
          >
            Talk to an Advisor now!
          </button>
          <button
            onClick={togglePanel}
            className="relative flex h-11 w-11 shrink-0 sm:h-14 sm:w-14 items-center justify-center rounded-full bg-[#373461] text-white shadow-lg transition-transform hover:scale-105"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5 sm:h-6 sm:w-6">
              <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path>
            </svg>
            {unread > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#DC2626] px-1 text-[10px] sm:h-5 sm:min-w-[20px] sm:text-[11px] font-semibold text-white">
                {unread}
              </span>
            )}
          </button>
        </div>
      ) : (
        <div className="flex h-[380px] w-72 flex-col rounded-2xl border border-[#0A1F1C]/10 bg-white shadow-xl sm:h-[420px] sm:w-80 max-sm:fixed max-sm:inset-x-3 max-sm:bottom-[calc(0.75rem+env(safe-area-inset-bottom))] max-sm:h-[min(78dvh,540px)] max-sm:w-auto max-sm:overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#0A1F1C]/8 px-4 py-3">
            <span className="text-[13.5px] font-semibold text-[#0A1F1C]">Chat with us</span>
            <button
              onClick={togglePanel}
              className="text-[#0A1F1C]/40 hover:text-[#0A1F1C]"
            >
              ✕
            </button>
          </div>

          {!online ? (
            <OfflineNotice checking={online === null} />
          ) : !session ? (
            <form onSubmit={startConversation} className="flex flex-1 flex-col gap-2 p-4">
              <input
                placeholder="Your name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="rounded-lg border border-[#0A1F1C]/12 bg-white px-3 py-2 text-base text-[#0A1F1C] outline-none focus:border-[#373461] sm:text-[13px]"
                required
              />
              <input
                placeholder="Your email"
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="rounded-lg border border-[#0A1F1C]/12 bg-white px-3 py-2 text-base text-[#0A1F1C] outline-none focus:border-[#373461] sm:text-[13px]"
                required
              />
              <textarea
                placeholder="How can we help?"
                value={form.body}
                onChange={(e) => setForm({ ...form, body: e.target.value })}
                rows={3}
                className="rounded-lg border border-[#0A1F1C]/12 bg-white px-3 py-2 text-base text-[#0A1F1C] outline-none focus:border-[#373461] sm:text-[13px]"
                required
              />
              <button
                disabled={sending}
                className="mt-auto rounded-lg bg-[#373461] py-2 text-[13px] font-semibold text-white transition-opacity disabled:opacity-50"
              >
                {sending ? "Starting…" : "Start chat"}
              </button>
            </form>
          ) : (
            <ActiveGuestChat
              session={session}
              messages={messages}
              setMessages={setMessages}
              draft={draft}
              setDraft={setDraft}
              sendMessage={sendMessage}
              sending={sending}
              firstUnreadId={firstUnreadId}
            />
          )}
        </div>
      )}
      {bookCallOpen && <BookCallModal onClose={() => setBookCallOpen(false)} />}
    </div>
  );
}

function OfflineNotice({ checking }: { checking: boolean }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
      {checking ? (
        <p className="text-[13px] text-[#0A1F1C]/40">Checking availability…</p>
      ) : (
        <>
          <p className="text-[13px] text-[#0A1F1C]/70">
            No advisor on seat right now, you can check our FAQ page for more information.
          </p>
          <a
            href={FAQ_URL}
            className="rounded-lg bg-[#373461] px-4 py-2 text-[13px] font-semibold text-white transition-opacity hover:opacity-90"
          >
            Visit FAQ
          </a>
        </>
      )}
    </div>
  );
}

interface ActiveGuestChatProps {
  session: Session;
  messages: any[];
  setMessages: React.Dispatch<React.SetStateAction<any[]>>;
  draft: string;
  setDraft: React.Dispatch<React.SetStateAction<string>>;
  sendMessage: (e: React.FormEvent) => void;
  sending: boolean;
  firstUnreadId: string | number | null;
}

/**
 * Child component that only mounts when session is defined.
 * Guarantees `useEchoPublic` never receives a null channel string.
 */
function ActiveGuestChat({
  session,
  messages,
  setMessages,
  draft,
  setDraft,
  sendMessage,
  sending,
  firstUnreadId,
}: ActiveGuestChatProps) {
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const dividerRef = useRef<HTMLDivElement>(null);
  const hasDoneInitialScroll = useRef(false);

  // First run (mount, i.e. whenever the panel opens): jump straight to the
  // "new messages" divider if there is one, so unread replies aren't buried
  // above the fold. Otherwise land at the bottom as before.
  // Every run after that: keep auto-scrolling to the bottom as new messages
  // arrive (sending, or the advisor replying while the panel stays open).
  useEffect(() => {
    if (!hasDoneInitialScroll.current) {
      hasDoneInitialScroll.current = true;
      if (dividerRef.current) {
        dividerRef.current.scrollIntoView({ block: "start" });
      } else {
        messagesEndRef.current?.scrollIntoView({ block: "end" });
      }
      return;
    }
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  return (
    <>
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain p-3">
        {groupMessagesByDate(messages).map((group) => (
          <div key={group.dateKey}>
            <div className="my-2 flex items-center justify-center">
              <span className="rounded-full bg-[#0A1F1C]/[0.05] px-2.5 py-0.5 text-[11px] font-medium text-[#0A1F1C]/50">
                {group.label}
              </span>
            </div>
            <div className="space-y-2">
              {group.messages.map((m: any) => (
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
                  <div className={`flex flex-col ${m.sender_type === "visitor" ? "items-end" : "items-start"}`}>
                    <div
                      className={`max-w-[85%] break-words rounded-lg px-3 py-1.5 text-[12.5px] sm:max-w-[80%] ${
                        m.sender_type === "visitor"
                          ? "bg-[#373461] text-white"
                          : "bg-[#0A1F1C]/[0.05] text-[#0A1F1C]"
                      }`}
                    >
                      {m.body}
                    </div>
                    <span className="mt-0.5 px-1 text-[10.5px] text-[#0A1F1C]/35">
                      {formatMessageTime(m.created_at)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>
      <form onSubmit={sendMessage} className="flex gap-2 border-t border-[#0A1F1C]/8 p-3">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Type a message…"
          className="min-w-0 flex-1 rounded-lg border border-[#0A1F1C]/12 bg-white px-3 py-1.5 text-base text-[#0A1F1C] outline-none focus:border-[#373461] sm:text-[13px]"
        />
        <button
          disabled={sending || !draft.trim()}
          className="shrink-0 rounded-lg bg-[#373461] px-3 py-1.5 text-[13px] font-semibold text-white transition-opacity disabled:opacity-50"
        >
          Send
        </button>
      </form>
    </>
  );
}