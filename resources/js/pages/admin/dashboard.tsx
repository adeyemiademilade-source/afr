import { Head, Link } from '@inertiajs/react';
import { dashboard } from '@/routes';
import { route } from 'ziggy-js';
import { Data } from '@/constants/mock-data'

export default function Dashboard() {
    
    return (
        <>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
              {Data.SAMPLE_CARDS.map((card) => {
                const Icon = card.icon;
                return (
                  <Link
                    key={card.route}
                    href={route(card.route)}
                    className="flex flex-col items-start gap-3 rounded-2xl border border-[#0A1F1C]/8 bg-white p-5 transition hover:border-[#0F3D2E]/30 hover:shadow-sm"
                  >
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0F3D2E]/8">
                      <Icon size={18} className="text-[#0F3D2E]" />
                    </span>
                    <span className="text-[14px] font-semibold">{card.label}</span>
                  </Link>
                );
              })}
            </div>
        </>
    );
}

Dashboard.layout = {
    breadcrumbs: [
        {
            title: 'Dashboard',
            href: dashboard(),
        },
    ],
};
