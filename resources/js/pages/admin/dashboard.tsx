import { Head, Link, router} from "@inertiajs/react";
import { useState } from "react";
import AdminLayout from "@/layouts/admin/layout";
import StatusBadge from "@/components/ui/status-badge";
import Pagination from "@/components/ui/pagination";
import { route } from "ziggy-js";
import clients from "@/routes/admin/clients";
import { dashboard } from "@/routes/admin";

const KYC_TONE = { pending: "gray", submitted: "gold", verified: "green", rejected: "red" };

export default function Index({ clients, filters }) {
  const [search, setSearch] = useState(filters.search || "");

  function applyFilters(next = {}) {
    router.get(route("admin.clients.index"), { search, kyc_status: filters.kyc_status, ...next }, { preserveState: true });
  }

  return (
    <>
      <Head title="Clients" />
      <h1 className="sr-only">Clients list</h1>

      <div className="mb-4 flex items-center gap-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && applyFilters()}
          placeholder="Search name or email…"
          className="w-64 rounded-xl border border-[#0A1F1C]/12 bg-white px-3.5 py-2 text-[13.5px] outline-none focus:border-blue-500"
        />
        <select
          value={filters.kyc_status || ""}
          onChange={(e) => applyFilters({ kyc_status: e.target.value })}
          className="rounded-xl border border-[#0A1F1C]/12 bg-white px-3 py-2 text-[13.5px]"
        >
          <option value="">All KYC statuses</option>
          {Object.keys(KYC_TONE).map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      <div className="overflow-y-auto rounded-2xl border border-[#0A1F1C]/8 bg-white">
        <table className="w-full text-left text-[13.5px]">
          <thead className="border-b border-[#0A1F1C]/8 bg-[#0A1F1C]/[0.02] text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">
            <tr>
              <th className="px-4 py-3">Reference</th>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Location</th>
              <th className="px-4 py-3">KYC</th>
              <th className="px-4 py-3">Engagements</th>
              <th className="px-4 py-3">LTV</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {clients.data.map((c) => (
              <tr key={c.id} className="border-b border-[#0A1F1C]/6 last:border-0">
                <td className="px-4 py-3 font-medium">{c.reference}</td>
                <td className="px-4 py-3">
                  <div>{c.name}</div>
                  <div className="text-[12px] text-[#0A1F1C]/40">{c.email}</div>
                </td>
                <td className="px-4 py-3">{c.location || "—"}</td>
                <td className="px-4 py-3"><StatusBadge label={c.kyc_status} tone={KYC_TONE[c.kyc_status]} /></td>
                <td className="px-4 py-3">{c.engagements_count}</td>
                <td className="px-4 py-3">₦{Number(c.lifetime_value).toLocaleString()}</td>
                <td className="px-4 py-3 text-right">
                  <Link href={route("admin.clients.show", c.id)} className="font-semibold text-[#0F3D2E]">View</Link>
                </td>
              </tr> 
            ))}
          </tbody>
        </table>
      </div>

      <Pagination paginator={clients} />
    </>
  );
}

Index.layout = {
    breadcrumbs: [
        {
            title: 'Clients',
            href: "/admin/clients",
        },
    ],
};