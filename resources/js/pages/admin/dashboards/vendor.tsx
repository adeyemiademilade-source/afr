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

      <div className="mb-4">
        <div className="text-[20px] font-semibold text-[#0A1F1C]">Vendor Dashboard</div>
        <div className="text-[13px] text-[#0A1F1C]/50">
          Quick links to what you have access to.
        </div>
      </div>

      {/* Always available, regardless of module permissions — this is the
          vendor's own work queue, not a toggleable module. */}
      <Link
        href={route("admin.vendor.jobs.index")}
        className="mb-3 block rounded-2xl border border-[#0A1F1C]/8 bg-white p-4 hover:border-[#0A1F1C]/20"
      >
        <div className="text-[14px] font-semibold text-[#0A1F1C]">My Jobs</div>
        <div className="text-[12.5px] text-[#0A1F1C]/50">
          View jobs assigned to you and record your progress.
        </div>
      </Link>

      {modules.length === 0 ? (
        <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white px-4 py-8 text-center text-[13.5px] text-[#0A1F1C]/40">
          No additional modules available yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {modules.map((m) => (
            <Link
              key={m.route}
              href={route(m.route)}
              className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-4 hover:border-[#0A1F1C]/20"
            >
              <div className="text-[14px] font-semibold text-[#0A1F1C]">{m.label}</div>
              {m.description && (
                <div className="text-[12.5px] text-[#0A1F1C]/50">{m.description}</div>
              )}
            </Link>
          ))}
        </div>
      )}
    </>
  );
}