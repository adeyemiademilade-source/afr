import { Head, Link } from "@inertiajs/react";
import { route } from "ziggy-js";

type ModuleLink = { label: string; description: string | null; route: string };

export default function AgentDashboard({ auth, modules }: { auth?: { user?: { name?: string } }; modules: ModuleLink[] }) {
  return (
    <>
      <Head title="Agent Dashboard" />

      <div className="mb-3 md:mb-6">
        <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">
          Welcome{auth?.user?.name ? `, ${auth.user.name}` : ""}
        </h1>
        <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
          Quick links to what you have access to.
        </p>
      </div>

      {modules.length === 0 ? (
        <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-4 text-[13px] md:p-6 md:text-[13.5px] text-[#0A1F1C]/50">
          No modules are currently assigned to your role. Ask an admin to grant access under Roles &amp; Modules.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2.5 md:gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {modules.map((m) => (
            <Link
              key={m.route}
              href={route(m.route)}
              className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-3.5 transition hover:border-[#373461]/30 hover:shadow-sm md:p-4"
            >
              <div className="text-[13.5px] font-semibold text-[#0A1F1C] md:text-[14px]">{m.label}</div>
              {m.description && <div className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:mt-1 md:text-[12.5px]">{m.description}</div>}
            </Link>
          ))}
        </div>
      )}
    </>
  );
}

AgentDashboard.layout = {
  breadcrumbs: [
    { title: "Dashboard", href: "/admin/agent" },
  ],
};
