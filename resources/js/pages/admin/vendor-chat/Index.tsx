import { Head, Link } from "@inertiajs/react";
import { route } from "ziggy-js";

type VendorRow = {
  id: number;
  name: string;
  category: string | null;
  latest_message: { body: string; created_at: string } | null;
  unread_count: number;
};

export default function VendorChatIndex({ vendors }: { vendors: VendorRow[] }) {
  return (
    <>
      <Head title="Vendor Messages" />

      <div className="mb-3 md:mb-4">
        <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">Vendor Messages</h1>
        <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
          Negotiate scope, pricing, or anything else with a vendor directly.
        </p>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white">
        {vendors.length === 0 ? (
          <div className="p-6 text-[13.5px] text-[#0A1F1C]/50">No vendors on file yet.</div>
        ) : (
          <div className="divide-y divide-[#0A1F1C]/6">
            {vendors.map((v) => (
              <Link
                key={v.id}
                href={route("admin.vendor-chat.show", v.id)}
                className="flex items-center justify-between px-4 py-3.5 transition hover:bg-[#0A1F1C]/[0.02]"
              >
                <div>
                  <div className="text-[14px] font-semibold text-[#0A1F1C]">
                    {v.name}
                    {v.category && <span className="ml-1.5 font-normal text-[#0A1F1C]/40">· {v.category}</span>}
                  </div>
                  {v.latest_message ? (
                    <div className="mt-0.5 max-w-md truncate text-[12.5px] text-[#0A1F1C]/50">
                      {v.latest_message.body}
                    </div>
                  ) : (
                    <div className="mt-0.5 text-[12.5px] text-[#0A1F1C]/30">No messages yet</div>
                  )}
                </div>
                {v.unread_count > 0 && (
                  <span className="rounded-full bg-[#373461] px-2 py-0.5 text-[11px] font-semibold text-white">
                    {v.unread_count}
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

VendorChatIndex.layout = {
  breadcrumbs: [
    { title: "Vendor chat", href: "/admin/vendor-chat" },
  ],
};
