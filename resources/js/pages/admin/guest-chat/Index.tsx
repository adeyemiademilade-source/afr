import { Head, Link, router } from "@inertiajs/react";
import { route } from "ziggy-js";
import { useEcho } from "@laravel/echo-react";
import { useState } from "react";
import { useAdvisorHeartbeat } from "@/hooks/use-advisor-heartbeat";

export default function GuestIndex({ conversations: initial, advisorId, isAdmin }: { conversations: any[]; advisorId: number | null; isAdmin: boolean }) {
  useAdvisorHeartbeat();
  const [conversations, setConversations] = useState(initial);

  useEcho("guest-chat-queue", "GuestConversationStarted", (e: any) => {
    setConversations((prev) => [{ id: e.id, name: e.name, status: "open", claimed_by_advisor_id: null, last_message_at: e.created_at }, ...prev]);
  });

  function claim(conversationId: number) {
    router.patch(route("admin.guest-chat.claim", conversationId), {}, { preserveScroll: true });
  }

  return (
    <>
      <Head title="Website Visitor Chats" />

      <div className="mb-3 md:mb-4">
        <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">Website Visitor Chats</h1>
        <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
          Live chats started by visitors on the marketing site.
        </p>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white">
        {conversations.length === 0 ? (
          <div className="p-6 text-[13.5px] text-[#0A1F1C]/50">No visitor chats right now.</div>
        ) : (
          <div className="divide-y divide-[#0A1F1C]/6">
            {conversations.map((c) => (
              <div key={c.id} title={c.status === "open" ? "Waiting for an advisor" : undefined} className={`flex items-center justify-between px-4 py-3.5 ${c.status === "open" ? "border-l-4 border-l-[#B3401F]" : ""}`}>
                <div>
                  <div className="text-[14px] font-semibold">{c.name}</div>
                  <div className="text-[12px] text-[#0A1F1C]/40">
                    {c.status === "open"
                      ? "Unclaimed"
                      : isAdmin || c.claimed_by_advisor_id === advisorId
                      ? "Claimed"
                      : "Claimed by another advisor"}
                  </div>
                </div>
                {c.status === "open" ? (
                  <button onClick={() => claim(c.id)} className="rounded-lg bg-[#373461] px-3 py-1.5 text-[12.5px] font-semibold text-white">
                    Claim
                  </button>
                ) : isAdmin || c.claimed_by_advisor_id === advisorId ? (
                  <Link href={route("admin.guest-chat.show", c.id)} className="text-[12.5px] font-semibold text-[#373461]">
                    Open
                  </Link>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

GuestIndex.layout = {
  breadcrumbs: [
    { title: "Guest chat", href: "/admin/guest-chat" },
  ],
};
