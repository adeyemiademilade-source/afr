import { Head, Link } from '@inertiajs/react';
import { route } from 'ziggy-js';

type OrderLink = { route: string; id: number };

type AdvisorOrder = {
    key: string;
    title: string;
    reference: string;
    package: string | null;
    status: string;
    status_label: string;
    link: OrderLink;
};

type AdvisorItem = {
    id: number;
    name: string;
    title: string | null;
    department: string | null;
    email: string | null;
    phone: string | null;
    bio: string | null;
    photo_url: string | null;
    is_primary: boolean;
    orders: AdvisorOrder[];
};

type UnassignedOrder = Omit<AdvisorOrder, 'status_label'> & { status_label?: string };

function statusClasses(status: string) {
    if (status === 'completed') return 'bg-emerald-50 text-emerald-700';
    if (status === 'cancelled') return 'bg-[#0A1F1C]/[0.05] text-[#0A1F1C]/50';
    return 'bg-[#373461]/10 text-[#373461]';
}

function headline(value: string) {
    return value.replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function initials(name: string) {
    return name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase())
        .join('');
}

function OrderRow({ order }: { order: UnassignedOrder }) {
    return (
        <Link
            href={route(order.link.route, order.link.id)}
            className="flex items-center justify-between gap-3 px-4 py-3 transition hover:bg-[#0A1F1C]/[0.02]"
        >
            <div className="min-w-0">
                <p className="truncate text-[13.5px] font-medium text-[#0A1F1C]">{order.title}</p>
                <p className="mt-0.5 truncate text-[12px] text-[#0A1F1C]/45">
                    {order.reference}
                    {order.package ? ` · Part of ${order.package}` : ''}
                </p>
            </div>
            <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${statusClasses(order.status)}`}>
                {order.status_label ?? headline(order.status)}
            </span>
        </Link>
    );
}

function Avatar({ advisor }: { advisor: AdvisorItem }) {
    if (advisor.photo_url) {
        return <img src={advisor.photo_url} alt={advisor.name} className="h-12 w-12 rounded-full object-cover" />;
    }

    return (
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#373461] text-[14px] font-semibold text-white">
            {initials(advisor.name)}
        </div>
    );
}

export default function Show({
    advisors,
    unassigned_orders,
}: {
    advisors: AdvisorItem[];
    unassigned_orders: UnassignedOrder[];
}) {
    const hasAnything = advisors.length > 0 || unassigned_orders.length > 0;

    return (
        <>
            <Head title="My Advisors" />

            <div className="mb-3 md:mb-4">
                <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">
                    {advisors.length > 1 ? 'My Advisors' : 'My Advisor'}
                </h1>
                <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
                    {advisors.length > 1
                        ? 'The advisors handling your orders, and which orders each one is working on.'
                        : 'Your assigned advisor for business registration and compliance support.'}
                </p>
            </div>

            {!hasAnything && (
                <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-4 md:p-6 text-[14px] text-[#0A1F1C]/60">
                    No advisor has been assigned to your account yet.
                </div>
            )}

            <div className="space-y-4">
                {advisors.map((advisor) => (
                    <div key={advisor.id} className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white">
                        <div className="flex flex-wrap items-start justify-between gap-4 p-4">
                            <div className="flex items-center gap-3">
                                <Avatar advisor={advisor} />
                                <div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <p className="text-[15px] font-semibold text-[#0A1F1C]">{advisor.name}</p>
                                        {advisor.is_primary && (
                                            <span className="rounded-full bg-[#373461] px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-wide text-white">
                                                Primary
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-[12.5px] text-[#0A1F1C]/50">
                                        {[advisor.title, advisor.department].filter(Boolean).join(' · ')}
                                    </p>
                                </div>
                            </div>

                            <div className="text-[13px] text-[#0A1F1C]/70 sm:text-right">
                                {advisor.email && <p>{advisor.email}</p>}
                                {advisor.phone && <p>{advisor.phone}</p>}
                            </div>
                        </div>

                        {advisor.bio && <p className="px-4 pb-4 text-[13px] text-[#0A1F1C]/60">{advisor.bio}</p>}

                        <div className="border-t border-[#0A1F1C]/6">
                            <div className="flex items-center justify-between bg-[#0A1F1C]/[0.02] px-4 py-2">
                                <h2 className="text-[11.5px] font-semibold uppercase tracking-wide text-[#0A1F1C]/50">
                                    Assigned orders
                                </h2>
                                <span className="text-[12px] text-[#0A1F1C]/40">{advisor.orders.length}</span>
                            </div>

                            {advisor.orders.length === 0 ? (
                                <p className="px-4 py-3 text-[13px] text-[#0A1F1C]/45">
                                    No orders have been routed to this advisor yet.
                                </p>
                            ) : (
                                <div className="divide-y divide-[#0A1F1C]/6">
                                    {advisor.orders.map((order) => (
                                        <OrderRow key={order.key} order={order} />
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                ))}

                {unassigned_orders.length > 0 && (
                    <div className="overflow-hidden rounded-2xl border border-dashed border-[#0A1F1C]/15 bg-white">
                        <div className="flex items-center justify-between bg-[#0A1F1C]/[0.02] px-4 py-2">
                            <h2 className="text-[11.5px] font-semibold uppercase tracking-wide text-[#0A1F1C]/50">
                                Awaiting advisor assignment
                            </h2>
                            <span className="text-[12px] text-[#0A1F1C]/40">{unassigned_orders.length}</span>
                        </div>
                        <div className="divide-y divide-[#0A1F1C]/6">
                            {unassigned_orders.map((order) => (
                                <OrderRow key={order.key} order={order} />
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </>
    );
}

Show.layout = {
  breadcrumbs: [
    { title: "My advisor", href: "/portal/advisor" },
  ],
};
