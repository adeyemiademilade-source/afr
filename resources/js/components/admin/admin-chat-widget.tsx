import { Link } from "@inertiajs/react";
import { useState } from "react";
import { route } from "@/lib/route";
import { useEcho } from "@laravel/echo-react";

type ClientRow = {
  id: number;
  name: string;
  latest_message?: { body: string; sender_id?: number; sender?: { id: number } } | null;
  unread_count?: number;
};

// One per client — a small listener component so each gets its own
// useEcho subscription without breaking the rules of hooks (you can't
// call a hook inside a loop, but you can render N instances of a
// component that each call it once).
function ClientChannelListener({
  clientId,
  onMessage,
}: {
  clientId: number;
  onMessage: (clientId: number, message: any) => void;
}) {
  useEcho(`chat.client.${clientId}`, "MessageSent", (e: any) => {
    onMessage(clientId, e);
  });
  return null;
}

export default function AdminChatWidget({
  clients: initialClients,
  selfId,
}: {
  clients: ClientRow[];
  selfId: number | undefined;
}) {
  const [clients, setClients] = useState(initialClients);
  const [open, setOpen] = useState(false);

  function handleMessage(clientId: number, message: any) {
    const isSelf = (message.sender?.id ?? message.sender_id) === selfId;
    setClients((prev) =>
      prev.map((c) =>
        c.id === clientId
          ? {
              ...c,
              latest_message: message,
              unread_count: isSelf ? (c.unread_count ?? 0) : (c.unread_count ?? 0) + 1,
            }
          : c
      )
    );
  }

  function openClient(clientId: number) {
    // Optimistically clear the badge; the show page itself is responsible
    // for marking messages read server-side.
    setClients((prev) => prev.map((c) => (c.id === clientId ? { ...c, unread_count: 0 } : c)));
  }

  const totalUnread = clients.reduce((sum, c) => sum + (c.unread_count ?? 0), 0);

  return (
    <div className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] right-4 z-50 flex flex-col items-end sm:bottom-6 sm:right-6">
      {clients.map((c) => (
        <ClientChannelListener key={c.id} clientId={c.id} onMessage={handleMessage} />
      ))}

      {open && (
        <div className="mb-3 flex max-h-[480px] w-[320px] flex-col overflow-hidden rounded-2xl max-sm:fixed max-sm:inset-x-3 max-sm:bottom-[calc(4.75rem+env(safe-area-inset-bottom))] max-sm:mb-0 max-sm:max-h-[min(72dvh,480px)] max-sm:w-auto border border-[#0A1F1C]/8 bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-[#0A1F1C]/8 px-4 py-3">
            <div className="text-[14px] font-semibold">Client messages</div>
            <button
              onClick={() => setOpen(false)}
              aria-label="Close"
              className="flex h-6 w-6 items-center justify-center rounded-full text-[#0A1F1C]/40 hover:bg-[#0A1F1C]/[0.06] hover:text-[#0A1F1C]"
            >
              ✕
            </button>
          </div>

          <div className="flex-1 overflow-y-auto">
            {clients.length === 0 ? (
              <div className="p-4 text-[13px] text-[#0A1F1C]/50">No clients assigned to you yet.</div>
            ) : (
              <div className="divide-y divide-[#0A1F1C]/6">
                {clients.map((c) => (
                  <Link
                    key={c.id}
                    href={route("admin.advisor-chat.show", c.id)}
                    onClick={() => openClient(c.id)}
                    className="flex items-center justify-between px-4 py-3 transition hover:bg-[#0A1F1C]/[0.02]"
                  >
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-semibold text-[#0A1F1C]">{c.name}</div>
                      {c.latest_message ? (
                        <div className="mt-0.5 max-w-[220px] truncate text-[12px] text-[#0A1F1C]/50 max-sm:max-w-[60vw]">
                          {c.latest_message.body}
                        </div>
                      ) : (
                        <div className="mt-0.5 text-[12px] text-[#0A1F1C]/30">No messages yet</div>
                      )}
                    </div>
                    {(c.unread_count ?? 0) > 0 && (
                      <span className="ml-2 flex-shrink-0 rounded-full bg-[#373461] px-2 py-0.5 text-[11px] font-semibold text-white">
                        {c.unread_count}
                      </span>
                    )}
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <button
        onClick={() => setOpen((o) => !o)}
        aria-label={open ? "Close messages" : "Open messages"}
        className="relative flex h-12 w-12 items-center justify-center rounded-full sm:h-14 sm:w-14 bg-[#373461] text-white shadow-lg transition-transform hover:scale-105"
      >
        {open ? (
          <span className="text-[20px]">✕</span>
        ) : (
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-6 w-6">
            <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
          </svg>
        )}
        {!open && totalUnread > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#C9A227] px-1 text-[11px] font-semibold text-white">
            {totalUnread}
          </span>
        )}
      </button>
    </div>
  );
}