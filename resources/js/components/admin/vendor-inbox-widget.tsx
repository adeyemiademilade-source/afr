import { Link } from "@inertiajs/react";
import { useState } from "react";
import { route } from "@/lib/route";
import { useEcho } from "@laravel/echo-react";

type VendorThread = {
  id: number;
  name: string;
  latest_message?: { body: string; sender_id?: number; sender?: { id: number } } | null;
  unread_count?: number;
};

// One per vendor — a small listener component so each thread gets its
// own useEcho subscription without breaking the rules of hooks (a hook
// can't be called inside a loop, but a component using one can be
// rendered N times).
function VendorChannelListener({
  vendorId,
  onMessage,
}: {
  vendorId: number;
  onMessage: (vendorId: number, message: any) => void;
}) {
  useEcho(`chat.vendor.${vendorId}`, "VendorMessageSent", (e: any) => {
    onMessage(vendorId, e);
  });
  return null;
}

/**
 * Admin/staff's side of the negotiation chat — a persistent floating
 * balloon, mounted in AdminLayout (see that file) so a vendor's reply
 * is visible no matter which module admin/staff is currently working
 * in. List-style rather than a single thread (unlike VendorChatWidget)
 * because staff negotiate with many vendors, not one — picking a
 * vendor here just navigates to that thread's full page
 * (admin.vendor-chat.show), same as clicking a row on the inbox index.
 */
export default function VendorInboxWidget({
  vendors: initialVendors,
  selfId,
}: {
  vendors: VendorThread[];
  selfId: number | undefined;
}) {
  const [vendors, setVendors] = useState(initialVendors);
  const [open, setOpen] = useState(false);

  function handleMessage(vendorId: number, message: any) {
    const isSelf = (message.sender?.id ?? message.sender_id) === selfId;
    setVendors((prev) =>
      prev.map((v) =>
        v.id === vendorId
          ? {
              ...v,
              latest_message: message,
              unread_count: isSelf ? (v.unread_count ?? 0) : (v.unread_count ?? 0) + 1,
            }
          : v
      )
    );
  }

  function openVendor(vendorId: number) {
    // Optimistically clear the badge; the thread page itself marks the
    // messages read server-side.
    setVendors((prev) => prev.map((v) => (v.id === vendorId ? { ...v, unread_count: 0 } : v)));
  }

  const totalUnread = vendors.reduce((sum, v) => sum + (v.unread_count ?? 0), 0);

  return (
    <div className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] right-4 z-50 flex flex-col items-end sm:bottom-6 sm:right-24">
      {vendors.map((v) => (
        <VendorChannelListener key={v.id} vendorId={v.id} onMessage={handleMessage} />
      ))}

      {open && (
        <div className="mb-3 flex max-h-[480px] w-[320px] flex-col overflow-hidden rounded-2xl max-sm:fixed max-sm:inset-x-3 max-sm:bottom-[calc(4.75rem+env(safe-area-inset-bottom))] max-sm:mb-0 max-sm:max-h-[min(72dvh,480px)] max-sm:w-auto border border-[#0A1F1C]/8 bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-[#0A1F1C]/8 px-4 py-3">
            <div className="text-[14px] font-semibold">Vendor messages</div>
            <button
              onClick={() => setOpen(false)}
              aria-label="Close"
              className="flex h-6 w-6 items-center justify-center rounded-full text-[#0A1F1C]/40 hover:bg-[#0A1F1C]/[0.06] hover:text-[#0A1F1C]"
            >
              ✕
            </button>
          </div>

          <div className="flex-1 overflow-y-auto">
            {vendors.length === 0 ? (
              <div className="p-4 text-[13px] text-[#0A1F1C]/50">No vendors on file yet.</div>
            ) : (
              <div className="divide-y divide-[#0A1F1C]/6">
                {vendors.map((v) => (
                  <Link
                    key={v.id}
                    href={route("admin.vendor-chat.show", v.id)}
                    onClick={() => openVendor(v.id)}
                    className="flex items-center justify-between px-4 py-3 transition hover:bg-[#0A1F1C]/[0.02]"
                  >
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-semibold text-[#0A1F1C]">{v.name}</div>
                      {v.latest_message ? (
                        <div className="mt-0.5 max-w-[220px] truncate text-[12px] text-[#0A1F1C]/50 max-sm:max-w-[60vw]">
                          {v.latest_message.body}
                        </div>
                      ) : (
                        <div className="mt-0.5 text-[12px] text-[#0A1F1C]/30">No messages yet</div>
                      )}
                    </div>
                    {(v.unread_count ?? 0) > 0 && (
                      <span className="ml-2 flex-shrink-0 rounded-full bg-[#373461] px-2 py-0.5 text-[11px] font-semibold text-white">
                        {v.unread_count}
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
        aria-label={open ? "Close vendor messages" : "Open vendor messages"}
        className="relative flex h-12 w-12 items-center justify-center rounded-full sm:h-14 sm:w-14 bg-[#0A1F1C] text-white shadow-lg transition-transform hover:scale-105"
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
