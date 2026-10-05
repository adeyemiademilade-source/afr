import { Head, router } from "@inertiajs/react";
import { route } from "ziggy-js";
import { ScrollTable } from "@/components/responsive-table";

type ModuleRow = { id: number; key: string; label: string; description: string | null; roles: string[] };
type RoleOption = { value: string; label: string };

export default function RolesIndex({ modules, roles }: { modules: ModuleRow[]; roles: RoleOption[] }) {
  function toggle(module: ModuleRow, role: string, checked: boolean) {
    const next = checked
      ? [...module.roles, role]
      : module.roles.filter((r) => r !== role);

    router.patch(route("admin.roles.update", module.id), { roles: next }, { preserveScroll: true });
  }

  return (
    <>
      <Head title="Roles & Modules" />

      <div className="mb-3 md:mb-4">
        <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">Roles & Modules</h1>
        <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
          Control which roles can access each part of the admin panel. Admin always has access to everything and isn't shown here — there's no way to accidentally remove it.
        </p>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white">
        <ScrollTable>
          <thead className="border-b border-[#0A1F1C]/8 bg-[#0A1F1C]/[0.02] text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">
            <tr>
              <th className="px-4 py-3">Module</th>
              {roles.map((r) => (
                <th key={r.value} className="px-4 py-3 text-center">{r.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {modules.map((m) => (
              <tr key={m.id} className="border-b border-[#0A1F1C]/6 last:border-0">
                <td className="px-4 py-3">
                  <div className="font-medium text-[#0A1F1C]">{m.label}</div>
                  {m.description && <div className="text-[12px] text-[#0A1F1C]/50">{m.description}</div>}
                </td>
                {roles.map((r) => (
                  <td key={r.value} className="px-4 py-3 text-center">
                    <input
                      type="checkbox"
                      checked={m.roles.includes(r.value)}
                      onChange={(e) => toggle(m, r.value, e.target.checked)}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </ScrollTable>
      </div>
    </>
  );
}

RolesIndex.layout = {
  breadcrumbs: [
    { title: "Roles & modules", href: "/admin/roles" },
  ],
};
