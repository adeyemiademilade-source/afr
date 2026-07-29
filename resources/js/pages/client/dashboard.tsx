import { Head, Link } from "@inertiajs/react";
import { route } from "ziggy-js";
import { Building2, Palette, Megaphone, MapPin, ShoppingBag } from "lucide-react";

const MODULES = [
  { label: "Business Registration", icon: Building2, routeName: "portal.business-registration.index" },
  { label: "Virtual Address", icon: MapPin, routeName: "portal.virtual-address.index" },
  { label: "Branding Orders", icon: Palette, routeName: "portal.branding-orders.index" },
  { label: "Digital Marketing", icon: Megaphone, routeName: "portal.digital-marketing.index" },
  { label: "Individual Services", icon: ShoppingBag, routeName: "portal.services.browse" },
];

export default function Dashboard() {
  return (
    <>
      <Head title="Dashboard" />

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {MODULES.map((mod) => {
          const Icon = mod.icon;

          return (
            <Link
              key={mod.label}
              href={route(mod.routeName)}
              className="flex flex-col items-start gap-3 rounded-2xl border border-[#0A1F1C]/8 bg-white p-5 transition hover:border-[#0F3D2E]/30 hover:shadow-sm"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0F3D2E]/8">
                <Icon size={18} className="text-[#0F3D2E]" />
              </span>
              <span className="text-[14px] font-semibold">{mod.label}</span>
            </Link>
          );
        })}
      </div>
    </>
  );
}