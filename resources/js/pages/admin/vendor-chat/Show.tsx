import { Head, Link, usePage } from "@inertiajs/react";
import { route } from "ziggy-js";
import VendorChatThread from "@/components/admin/vendor-chat-thread";

export default function VendorChatShow({ vendor, messages }: { vendor: { id: number; name: string }; messages: any[] }) {
  const { auth } = usePage().props as any;
  const isStaffSide = auth?.user?.role === "admin" || auth?.user?.role === "staff";

  return (
    <>
      <Head title={isStaffSide ? `Chat — ${vendor.name}` : "Messages"} />

      <div className="mb-3 md:mb-4">
        <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">
          {isStaffSide ? "Chat" : "Messages"}
        </h1>
        <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
          {isStaffSide ? `Conversation with ${vendor.name}.` : "Messages with Admin."}
        </p>
      </div>

      {isStaffSide && (
        <div className="mb-4 flex items-center justify-between">
          <Link href={route("admin.vendor-chat.index")} className="text-[13px] font-semibold text-[#0A1F1C]/60 hover:text-[#0A1F1C]">
            ← Back to conversations
          </Link>
          <Link
            href={route("admin.vendors.show", vendor.id)}
            className="text-[12.5px] font-semibold text-[#373461] hover:underline"
          >
            View vendor profile
          </Link>
        </div>
      )}

      <div className="mb-3 text-[15px] font-semibold text-[#0A1F1C]">
        {isStaffSide ? vendor.name : "Messages with Admin"}
      </div>

      <VendorChatThread
        storeUrl={isStaffSide ? route("admin.vendor-chat.messages.store", vendor.id) : route("admin.vendor.messages.store")}
        channel={`chat.vendor.${vendor.id}`}
        initialMessages={messages}
        emptyLabel={isStaffSide ? "No messages yet — say hello." : "No messages yet — reach out with any questions."}
      />
    </>
  );
}

VendorChatShow.layout = {
  breadcrumbs: [
    { title: "Vendor chat", href: "/admin/vendor-chat" },
    { title: "Conversation", href: "#" },
  ],
};
