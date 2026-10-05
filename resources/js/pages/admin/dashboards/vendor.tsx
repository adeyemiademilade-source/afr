import { Head, Link } from "@inertiajs/react";
import { route } from "ziggy-js";

type ModuleLink = {
  label: string;
  description: string | null;
  route: string;
};

export default function VendorDashboard({ modules = [] }: { modules?: ModuleLink[] }) {
  return (
    <>
      <Head title="Vendor Dashboard" />

      <div className="mb-3 md:mb-4">
        <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">Vendor Dashboard</h1>
        <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
          Quick links to what you have access to.
        </p>
      </div>

      {/* Always available, regardless of module permissions — this is the
          vendor's own work queue, not a toggleable module. */}
      <Link
        href={route("admin.vendor.jobs.index")}
        className="mb-2.5 block rounded-2xl border border-[#0A1F1C]/8 bg-white p-3.5 hover:border-[#0A1F1C]/20 md:mb-3 md:p-4"
      >
        <div className="text-[13.5px] font-semibold text-[#0A1F1C] md:text-[14px]">My Jobs</div>
        <div className="text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[12.5px]">
          View jobs assigned to you and record your progress.
        </div>
      </Link>

      {modules.length === 0 ? (
        <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white px-4 py-6 text-center text-[13px] md:py-8 md:text-[13.5px] text-[#0A1F1C]/40">
          No additional modules available yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2.5 md:gap-3 sm:grid-cols-2">
          {modules.map((m) => (
            <Link
              key={m.route}
              href={route(m.route)}
              className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-3.5 hover:border-[#0A1F1C]/20 md:p-4"
            >
              <div className="text-[13.5px] font-semibold text-[#0A1F1C] md:text-[14px]">{m.label}</div>
              {m.description && (
                <div className="text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[12.5px]">{m.description}</div>
              )}
            </Link>
          ))}
        </div>
      )}
    </>
  );
}

VendorDashboard.layout = {
  breadcrumbs: [
    { title: "Dashboard", href: "/admin/vendor" },
  ],
};
