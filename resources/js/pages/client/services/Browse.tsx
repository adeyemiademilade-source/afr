import { Head, router } from "@inertiajs/react";
import Pagination from "@/components/admin/pagination";
import { route } from "ziggy-js";

export default function Browse({ services, filters }: { services: any; filters: any }) {
  function applySearch(search: string) {
    router.get(route("portal.services.browse"), { search }, { preserveState: true });
  }

  return (
    <>
      <Head title="Browse Services" />

      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 className="text-[16px] font-semibold">Browse services</h1>
        <input
          placeholder="Search services…"
          defaultValue={filters.search || ""}
          onChange={(e) => applySearch(e.target.value)}
          className="w-64 rounded-xl border border-[#0A1F1C]/12 bg-white px-3 py-2 text-[13.5px]"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {services.data.map((s: any) => (
          <div key={s.id} className="flex flex-col justify-between rounded-2xl border border-[#0A1F1C]/8 bg-white p-4">
            <div>
              <div className="text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">{s.service_type?.name || "Service"}</div>
              <div className="mt-1 text-[15px] font-semibold">{s.name}</div>
              {s.description && <p className="mt-1 text-[12.5px] text-[#0A1F1C]/60">{s.description}</p>}
            </div>
            <div className="mt-4 flex items-center justify-between">
              <span className="text-[14px] font-semibold">₦{Number(s.price).toLocaleString()}</span>
              <a
                href={route("portal.orders.new", { track: "service", service_id: s.id })}
                className="rounded-lg bg-[#0F3D2E] px-3 py-1.5 text-[12.5px] font-semibold text-white"
              >
                Order
              </a>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4">
        <Pagination paginator={services} />
      </div>
    </>
  );
}

// import { Head, router, useForm } from "@inertiajs/react";
// import { useState } from "react";
// import Modal from "@/components/admin/modal";
// import Pagination from "@/components/admin/pagination";
// import { route } from "ziggy-js";

// export default function Browse({ services, filters, engagements }: { services: any; filters: any; engagements: any[] }) {
//   const [ordering, setOrdering] = useState<any>(null);
//   const orderForm = useForm({ service_id: "", engagement_id: "", notes: "" });

//   function applySearch(search: string) {
//     router.get(route("portal.services.browse"), { search }, { preserveState: true });
//   }

//   function openOrder(service: any) {
//     orderForm.setData({ service_id: service.id, engagement_id: "", notes: "" });
//     setOrdering(service);
//   }

//   function submitOrder(e: React.FormEvent<HTMLFormElement>) {
//     e.preventDefault();
//     orderForm.post(route("portal.services.store"), {
//       onSuccess: () => { orderForm.reset(); setOrdering(null); },
//     });
//   }

//   return (
//     <>
//       <Head title="Browse Services" />

//       <div className="mb-4 flex items-center justify-between gap-3">
//         <h1 className="text-[16px] font-semibold">Browse services</h1>
//         <input
//           placeholder="Search services…"
//           defaultValue={filters.search || ""}
//           onChange={(e) => applySearch(e.target.value)}
//           className="w-64 rounded-xl border border-[#0A1F1C]/12 bg-white px-3 py-2 text-[13.5px]"
//         />
//       </div>

//       <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
//         {services.data.map((s: any) => (
//           <div key={s.id} className="flex flex-col justify-between rounded-2xl border border-[#0A1F1C]/8 bg-white p-4">
//             <div>
//               <div className="text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">{s.service_type?.name || "Service"}</div>
//               <div className="mt-1 text-[15px] font-semibold">{s.name}</div>
//               {s.description && <p className="mt-1 text-[12.5px] text-[#0A1F1C]/60">{s.description}</p>}
//             </div>
//             <div className="mt-4 flex items-center justify-between">
//               <span className="text-[14px] font-semibold">₦{Number(s.price).toLocaleString()}</span>
//               <button onClick={() => openOrder(s)} className="rounded-lg bg-[#0F3D2E] px-3 py-1.5 text-[12.5px] font-semibold text-white">
//                 Order
//               </button>
//             </div>
//           </div>
//         ))}
//       </div>

//       <div className="mt-4">
//         <Pagination paginator={services} />
//       </div>

//       {ordering && (
//         <Modal title={`Order ${ordering.name}`} onClose={() => setOrdering(null)}>
//           <form onSubmit={submitOrder} className="space-y-3">
//             <p className="text-[13.5px] text-[#0A1F1C]/70">
//               ₦{Number(ordering.price).toLocaleString()}
//             </p>
//             <select value={orderForm.data.engagement_id} onChange={(e) => orderForm.setData("engagement_id", e.target.value)} className="input">
//               <option value="">No engagement (standalone)</option>
//               {engagements.map((e) => <option key={e.id} value={e.id}>{e.reference}</option>)}
//             </select>
//             <textarea placeholder="Notes (optional)" value={orderForm.data.notes} onChange={(e) => orderForm.setData("notes", e.target.value)} className="input" rows={3} />
//             <button disabled={orderForm.processing} className="btn-primary">
//               {orderForm.processing ? "Submitting…" : "Confirm order"}
//             </button>
//           </form>
//         </Modal>
//       )}
//     </>
//   );
// }