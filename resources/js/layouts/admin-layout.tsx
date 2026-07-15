import { Head, Link, usePage } from "@inertiajs/react";
import {
  Building2, Users, FileText, UserCog, CreditCard,
  ShieldCheck, Palette, MapPin, Megaphone, Package as PackageIcon,
  LayoutDashboard,
} from "lucide-react";
import { route } from "ziggy-js";



export default function AdminLayout({ title, children }: { title: string; children: React.ReactNode }) {
  const { url, props } = usePage();
  const flash = props.flash?.status;
  const user = props.auth?.user;

  return (
    <>
      <Head title={title} />

        {flash && (
          <div className="mx-6 mt-4 rounded-xl bg-[#0B6E4F]/10 px-4 py-2.5 text-[13px] font-medium text-[#0B6E4F]">
            {flash}
          </div>
        )}        
        <main className="flex-1 overflow-y-auto p-6">
          <div className="mx-auto max-w-7xl">
            {children}
          </div>
        </main>
    </>
  );
}
