import { Head, router } from "@inertiajs/react";
import AdminLayout from "@/layouts/admin-layout";
import StatusBadge from "@/components/ui/status-badge";
import { route } from "ziggy-js";
import clients from "@/routes/admin/clients";

export default function Show({ client } : { client: any }) {
  function updateKyc(status: string) {
    router.patch(route("admin.clients.update", client.id), { kyc_status: status }, { preserveScroll: true });
  }

  return (
    <>
      <Head title={client.name} />

      <div className="mb-3 md:mb-4">
        <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">{client.name}</h1>
        <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">Client profile and KYC status.</p>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-3 rounded-2xl border border-[#0A1F1C]/8 bg-white p-4 md:mb-6 md:gap-4 md:p-6 sm:grid-cols-4">
        <div>
          <p className="text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">Reference</p>
          <p className="font-semibold">{client.reference}</p>
        </div>
        <div>
          <p className="text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">Email</p>
          <p className="font-semibold">{client.email}</p>
        </div>
        <div>
          <p className="text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">Phone</p>
          <p className="font-semibold">{client.phone || "—"}</p>
        </div>
        <div>
          <p className="text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">KYC status</p>
          <select
            value={client.kyc_status}
            onChange={(e) => updateKyc(e.target.value)}
            className="mt-1 rounded-lg border border-[#0A1F1C]/12 px-2 py-1 text-[13px]"
          >
            {["pending", "submitted", "verified", "rejected"].map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
      </div>

      <Section title="Engagements">
        {client.engagements?.length ? client.engagements.map((e) => (
          <Row key={e.id} left={`${e.reference} — ${e.package?.name ?? "—"}`} right={<StatusBadge label={e.status} tone="gray" />} />
        )) : <Empty />}
      </Section>

      <Section title="Documents">
        {client.documents?.length ? client.documents.map((d) => (
          <Row key={d.id} left={`${d.reference} — ${d.type}`} right={<StatusBadge label={d.status} tone={d.status === "approved" ? "green" : d.status === "rejected" ? "red" : "gray"} />} />
        )) : <Empty />}
      </Section>

      <Section title="Payments">
        {client.payments?.length ? client.payments.map((p) => (
          <Row key={p.id} left={`${p.reference} — ₦${Number(p.amount).toLocaleString()}`} right={<StatusBadge label={p.status} tone={p.status === "success" ? "green" : "gray"} />} />
        )) : <Empty />}
      </Section>

      <Section title="Compliance obligations">
        {client.compliance_obligations?.length ? client.compliance_obligations.map((o) => (
          <Row key={o.id} left={`${o.reference} — ${o.type}`} right={<StatusBadge label={o.status} tone={o.status === "overdue" ? "red" : o.status === "completed" ? "green" : "gray"} />} />
        )) : <Empty />}
      </Section>
    </>
  );
}

Show.layout = {
    breadcrumbs: [
        {
            title: 'Clients',
            href: "/admin/clients",
        }, 
        {            
            title: 'Client details',
            href: "#",
        }
    ],
};


function Section({ title, children }: { title: string, children: React.ReactNode }) {
  return (
    <div className="mb-4 rounded-2xl border border-[#0A1F1C]/8 bg-white p-5">
      <p className="mb-3 font-serif text-[15px] font-semibold">{title}</p>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

function Row({ left, right }: { left: string, right: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between border-b border-[#0A1F1C]/6 pb-2 text-[13.5px] last:border-0 last:pb-0">
      <span>{left}</span>
      {right}
    </div>
  );
}

function Empty() {
  return <p className="text-[13px] text-[#0A1F1C]/35">Nothing here yet.</p>;
}
