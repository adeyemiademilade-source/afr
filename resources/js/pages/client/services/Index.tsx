import { formatMoney } from '@/lib/currency';
import { Head, Link } from "@inertiajs/react";
import { Search } from "lucide-react";
import { ViewLink } from "@/components/client/status-icon";
import ResponsiveTable, { RowMenu } from "@/components/responsive-table";
import Pagination from "@/components/admin/pagination";
import { route } from "ziggy-js";

const STATUS_TONE: Record<string, string> = {
  pending_payment: "gold", in_progress: "blue", completed: "green", cancelled: "red",
};

export default function Index({ orders }: { orders: any }) {
  return (
    <>
      <Head title="My Service Orders" />

      <div className="mb-3 md:mb-4 flex items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">My Service Orders</h1>
          <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">Individual services you've ordered, with their status and payment.</p>
        </div>
        <Link
          href={route("portal.services.browse")}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#373461] px-3 py-1.5 text-[12.5px] font-semibold text-white md:px-4 md:py-2 md:text-[13.5px]"
        >
          <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
          Browse services
        </Link>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white">
        <ResponsiveTable>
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
                <td data-cell="title" className="px-4 py-3 font-medium">
                  <Link href={route("portal.services.show", o.id)} className="hover:underline">{o.reference}</Link>
                </td>
                <td data-cell="meta" data-label="Service" className="px-4 py-3">{o.service?.name}</td>
                <td data-cell="meta" data-label="Payment" className="px-4 py-3">
                  {o.paid ? (
                    <span className="text-[12px] font-semibold text-[#373461]">Paid</span>
                  ) : o.amount == null ? (
                    <span className="text-[12px] font-semibold text-[#8A6D1D]">Awaiting quote</span>
                  ) : (
                    <span className="text-[12px] font-semibold text-[#B3401F]">{formatMoney(o.amount)} due</span>
                  )}
                </td>
                <td data-cell="status" className="px-4 py-3 capitalize">{o.status.replace(/_/g, " ")}</td>
                <td data-cell="actions" className="px-4 py-3 text-right">
                  <div className="hidden md:block">
                    <ViewLink href={route("portal.services.show", o.id)} label={`View ${o.reference}`} />
                  </div>
                  <RowMenu
                    label={`Actions for ${o.reference}`}
                    actions={[{ label: "View", href: route("portal.services.show", o.id) }]}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </ResponsiveTable>
      </div>

      <Pagination paginator={orders} />
    </>
  );
}

Index.layout = {
  breadcrumbs: [
    { title: "My orders", href: "/portal/services/orders" },
  ],
};
