import { Head, Link, useForm } from "@inertiajs/react";
import { FormEvent } from "react";
import { route } from "ziggy-js";
import StatusBadge from "@/components/admin/status-badge";

const STATUS_TONE: Record<string, string> = {
  pending: "gold",
  active: "green",
  suspended: "red",
  expired: "gray",
  cancelled: "red",
};

const STATUSES = ["pending", "active", "suspended", "expired", "cancelled"];

interface Subscription {
  id: number;
  reference: string;
  hosting_plan: string | null;
  domain: string | null;
  server: string | null;
  status: string;
  starts_at: string | null;
  renews_at: string | null;
  auto_renew: boolean;
  notes: string | null;
  advisor_id: number | null;
  client: { id: number; name: string; email: string; phone: string | null };
  advisor: { id: number; user: { name: string; email: string } } | null;
  service_order: { id: number; reference: string; status: string; amount: number | null; paid: boolean; created_at: string } | null;
}

interface Props {
  subscription: Subscription;
  advisors: { id: number; user: { name: string } }[];
}

export default function Show({ subscription, advisors }: Props) {
  const form = useForm({
    advisor_id: subscription.advisor_id ?? "",
    hosting_plan: subscription.hosting_plan ?? "",
    domain: subscription.domain ?? "",
    server: subscription.server ?? "",
    status: subscription.status,
    starts_at: subscription.starts_at ?? "",
    renews_at: subscription.renews_at ?? "",
    auto_renew: subscription.auto_renew,
    notes: subscription.notes ?? "",
  });

  const save = (e: FormEvent) => {
    e.preventDefault();
    form.patch(route("admin.hosting-services.update", subscription.id));
  };

  return (
    <>
      <Head title={`Hosting — ${subscription.reference}`} />
      <div className="mx-auto max-w-3xl space-y-6 p-6">
        <div>
          <Link href={route("admin.hosting-services.index")} className="text-sm text-slate-500 hover:underline">
            &larr; Back to hosting services
          </Link>
        </div>

        <div className="flex items-start justify-between">
          <div>
            <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">{subscription.reference}</h1>
            <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">{subscription.client.name} · {subscription.client.email}</p>
          </div>
          <StatusBadge label={subscription.status} tone={STATUS_TONE[subscription.status] ?? "gray"} />
        </div>

        {subscription.service_order && (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
            Purchased via order{" "}
            <Link
              href={route("admin.service-orders.show", subscription.service_order.id)}
              className="font-semibold text-slate-900 hover:underline"
            >
              {subscription.service_order.reference}
            </Link>{" "}
            — {subscription.service_order.paid ? "paid" : "unpaid"}, {subscription.service_order.status}
          </div>
        )}

        <form onSubmit={save} className="space-y-4 rounded-lg border border-slate-200 p-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-medium text-slate-500">Plan</label>
              <input
                type="text"
                value={form.data.hosting_plan}
                onChange={(e) => form.setData("hosting_plan", e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1.5 text-[12.5px] md:text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-500">Domain</label>
              <input
                type="text"
                value={form.data.domain}
                onChange={(e) => form.setData("domain", e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1.5 text-[12.5px] md:text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-500">Server</label>
              <input
                type="text"
                value={form.data.server}
                onChange={(e) => form.setData("server", e.target.value)}
                placeholder="e.g. ns1.dasformation.com"
                className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1.5 text-[12.5px] md:text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-500">Status</label>
              <select
                value={form.data.status}
                onChange={(e) => form.setData("status", e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1.5 text-[12.5px] md:text-sm"
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-slate-500">Advisor</label>
              <select
                value={form.data.advisor_id}
                onChange={(e) => form.setData("advisor_id", e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1.5 text-[12.5px] md:text-sm"
              >
                <option value="">Unassigned</option>
                {advisors.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.user.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-end gap-2">
              <input
                id="auto_renew"
                type="checkbox"
                checked={form.data.auto_renew}
                onChange={(e) => form.setData("auto_renew", e.target.checked)}
                className="h-4 w-4"
              />
              <label htmlFor="auto_renew" className="text-sm text-slate-600">
                Auto-renew
              </label>
            </div>
            <div>
              <label className="text-xs font-medium text-slate-500">Starts</label>
              <input
                type="date"
                value={form.data.starts_at}
                onChange={(e) => form.setData("starts_at", e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1.5 text-[12.5px] md:text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-500">Renews</label>
              <input
                type="date"
                value={form.data.renews_at}
                onChange={(e) => form.setData("renews_at", e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1.5 text-[12.5px] md:text-sm"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-slate-500">Notes</label>
            <textarea
              value={form.data.notes}
              onChange={(e) => form.setData("notes", e.target.value)}
              rows={3}
              className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1.5 text-[12.5px] md:text-sm"
            />
          </div>

          <div className="flex gap-2 border-t border-slate-200 pt-4">
            <button
              type="submit"
              disabled={form.processing}
              className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              {form.processing ? "Saving…" : "Save changes"}
            </button>
            <Link
              href={route("admin.hosting-services.renew", subscription.id)}
              method="patch"
              as="button"
              className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Renew (+12 months)
            </Link>
          </div>
        </form>
      </div>
    </>
  );
}

Show.layout = {
  breadcrumbs: [
    { title: "Hosting services", href: "/admin/hosting-services" },
    { title: "Hosting details", href: "#" },
  ],
};
