import { Head, Link } from "@inertiajs/react";
import { route } from "ziggy-js";

type ModuleLink = { label: string; description: string | null; route: string };

export default function AdvisorDashboard({ auth, modules }: { auth?: { user?: { name?: string } }; modules: ModuleLink[] }) {
  return (
    <>
      <Head title="Advisor Dashboard" />

      <div className="mb-6">
        <div className="text-[20px] font-semibold text-[#0A1F1C]">
          Welcome{auth?.user?.name ? `, ${auth.user.name}` : ""}
        </div>
        <div className="text-[13px] text-[#0A1F1C]/50">Advisor dashboard</div>
      </div>

      {modules.length === 0 ? (
        <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-6 text-[13.5px] text-[#0A1F1C]/50">
          No modules are currently assigned to your role. Ask an admin to grant access under Roles &amp; Modules.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {modules.map((m) => (
            <Link
              key={m.route}
              href={route(m.route)}
              className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-4 transition hover:border-[#373461]/30 hover:shadow-sm"
            >
              <div className="text-[14px] font-semibold text-[#0A1F1C]">{m.label}</div>
              {m.description && <div className="mt-1 text-[12.5px] text-[#0A1F1C]/50">{m.description}</div>}
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
