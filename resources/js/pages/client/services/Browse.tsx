import { Head, router } from "@inertiajs/react";
import Pagination from "@/components/admin/pagination";
import { route } from "ziggy-js";
import * as Icons from "lucide-react";
import { Package as PackageIcon, LucideIcon } from "lucide-react";

/**
 * Resolves a stored icon name (services.icon, e.g. "Palette") to its
 * lucide-react component. Falls back to a generic package icon when
 * unset or when the stored name doesn't match a real export — a typo'd
 * or since-renamed icon name shouldn't break the page.
 */
function resolveIcon(name: string | null | undefined): LucideIcon {
  if (!name) return PackageIcon;
  const icon = (Icons as unknown as Record<string, LucideIcon>)[name];
  return icon ?? PackageIcon;
}

function ServiceCard({ s }: { s: any }) {
  const Icon = resolveIcon(s.icon);
  return (
    <div className="flex flex-col justify-between rounded-2xl border border-[#0A1F1C]/8 bg-white p-4">
      <div>
        <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-[#373461]/8 text-[#373461]">
          <Icon size={18} />
        </div>
        <div className="mt-1 text-[15px] font-semibold">{s.name}</div>
        {s.description && <p className="mt-1 text-[12.5px] text-[#0A1F1C]/60">{s.description}</p>}
      </div>
      <div className="mt-4 flex items-center justify-between gap-3">
        {s.price == null ? (
          <span className="text-[12.5px] font-semibold text-[#0A1F1C]/50">
            Quote after assessment
          </span>
        ) : (
          <span className="text-[14px] font-semibold">₦{Number(s.price).toLocaleString()}</span>
        )}
        <a
          href={route("portal.orders.new", { track: "service", service_id: s.id })}
          className="rounded-lg bg-[#373461] px-3 py-1.5 text-[12.5px] font-semibold text-white"
        >
          Order
        </a>
      </div>
    </div>
  );
}

export default function Browse({ services, filters }: { services: any; filters: any }) {
  function applySearch(search: string) {
    router.get(route("portal.services.browse"), { search }, { preserveState: true });
  }

  // Groups this page's services by ServiceType (s.service_type?.name,
  // same relation-object shape used in order-wizard.tsx's catalog
  // step). Grouping only covers services.data — i.e. the current
  // paginated page — since that's all the server hands us here; a
  // service type split across two pages will show its cards under the
  // same heading on each page rather than as one combined group.
  const groups = new Map<string, any[]>();
  services.data.forEach((s: any) => {
    const typeName = s.service_type?.name || "Other";
    if (!groups.has(typeName)) groups.set(typeName, []);
    groups.get(typeName)!.push(s);
  });
  const groupedServices = Array.from(groups.entries()).sort(([a], [b]) => a.localeCompare(b));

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

      {groupedServices.map(([typeName, items]) => (
        <div key={typeName} className="mb-6">
          <h2 className="mb-3 text-[11px] font-bold uppercase tracking-wide text-[#0A1F1C]/40">{typeName}</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((s) => (
              <ServiceCard key={s.id} s={s} />
            ))}
          </div>
        </div>
      ))}
      {services.data.length === 0 && (
        <p className="py-10 text-center text-[13px] text-[#0A1F1C]/40">No services found.</p>
      )}

      <div className="mt-4">
        <Pagination paginator={services} />
      </div>
    </>
  );
}