import { Head, Link } from "@inertiajs/react";
import { route } from "ziggy-js";

export default function Index({ clients }: { clients: any[] }) {
  return (
    <>
      <Head title="Client Messages" />

      <div className="mb-3 md:mb-4">
        <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">Client Messages</h1>
        <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
          Direct conversations with clients assigned to you.
        </p>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white">
        {clients.length === 0 ? (
          <div className="p-6 text-[13.5px] text-[#0A1F1C]/50">
            No clients assigned to you yet.
          </div>
        ) : (
          <div className="divide-y divide-[#0A1F1C]/6">
            {clients.map((c) => (
              <Link
                key={c.id}
                href={route("admin.advisor-chat.show", c.id)}
                title={c.unread_count > 0 ? "Unread messages" : undefined}
                className={`flex items-center justify-between px-4 py-3.5 transition hover:bg-[#0A1F1C]/[0.02] ${c.unread_count > 0 ? "border-l-4 border-l-[#B3401F]" : ""}`}
              >
                <div>
                  <div className="text-[14px] font-semibold text-[#0A1F1C]">{c.name}</div>
                  {c.latest_message ? (
                    <div className="mt-0.5 max-w-md truncate text-[12.5px] text-[#0A1F1C]/50">
                      {c.latest_message.body}
                    </div>
                  ) : (
                    <div className="mt-0.5 text-[12.5px] text-[#0A1F1C]/30">No messages yet</div>
                  )}
                </div>
                {c.unread_count > 0 && (
                  <span className="rounded-full bg-[#373461] px-2 py-0.5 text-[11px] font-semibold text-white">
                    {c.unread_count}
                  </span>
                )}
              </Link>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

Index.layout = {
  breadcrumbs: [
    { title: "Chat", href: "/admin/advisor-chat" },
  ],
};
