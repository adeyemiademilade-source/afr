import { Head, Link } from "@inertiajs/react";
import Pagination from "@/components/admin/pagination";
import { route } from "ziggy-js";

const STATUS_TONE: Record<string, string> = {
  pending_payment: "gold", in_progress: "blue", completed: "green", cancelled: "red",
};

export default function Index({ orders }: { orders: any }) {
  return (
    <>
      <Head title="My Service Orders" />

      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 className="text-[16px] font-semibold">Your service orders</h1>
        <Link href={route("portal.services.browse")} className="rounded-xl bg-[#373461] px-4 py-2 text-[13.5px] font-semibold text-white">
          Browse services
        </Link>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white">
        <table className="w-full text-left text-[13.5px]">
          <thead className="border-b border-[#0A1F1C]/8 bg-[#0A1F1C]/[0.02] text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">
            <tr>
              <th className="px-4 py-3">Reference</th>
              <th className="px-4 py-3">Service</th>
              <th className="px-4 py-3">Payment</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {orders.data.map((o: any) => (
              <tr key={o.id} className="border-b border-[#0A1F1C]/6 last:border-0">
                <td className="px-4 py-3 font-medium">{o.reference}</td>
                <td className="px-4 py-3">{o.service?.name}</td>
                <td className="px-4 py-3">
                  {o.paid ? (
                    <span className="text-[12px] font-semibold text-[#373461]">Paid</span>
                  ) : o.amount == null ? (
                    <span className="text-[12px] font-semibold text-[#8A6D1D]">Awaiting quote</span>
                  ) : (
                    <span className="text-[12px] font-semibold text-[#B3401F]">₦{Number(o.amount).toLocaleString()} due</span>
                  )}
                </td>
                <td className="px-4 py-3 capitalize">{o.status.replace(/_/g, " ")}</td>
                <td className="px-4 py-3 text-right">
                  <Link href={route("portal.services.show", o.id)} className="font-semibold text-[#0A1F1C]/60 hover:text-[#0A1F1C]">
                    View
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Pagination paginator={orders} />
    </>
  );
}