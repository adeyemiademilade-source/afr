import { Head, Link, router } from "@inertiajs/react";
import { route } from "ziggy-js";
import StatusBadge from "@/components/admin/status-badge";
import ResponsiveTable from "@/components/responsive-table";

type VerificationStatus = "pending" | "verified" | "rejected";

type Advisor = {
  id: number;
  reference: string;
  user: { id: number; name: string; email: string } | null;
  title: string;
  department: string | null;
  location: string | null;
  status: "active" | "inactive" | "suspended";
  max_cases: number;
  bio: string | null;
  photo_url: string | null;
  last_seen_at: string | null;
  document_path: string | null;
  document_original_name: string | null;
  verification_status: VerificationStatus;
  verification_notes: string | null;
  profile_submitted_at: string | null;
  verified_at: string | null;
  verified_by: { id: number; name: string } | null;
  created_at: string | null;
};

type CaseRow = {
  key: string;
  kind: "engagement" | "order";
  reference: string | null;
  client_name: string | null;
  service_name: string | null;
  status: string;
  sla_status: "on_track" | "at_risk" | "breached" | null;
  documents_pending: number;
  created_at: string | null;
  url: string;
};

type ClientRow = {
  id: number;
  reference: string;
  name: string;
  email: string | null;
  kyc_status: string | null;
  is_primary: boolean;
  url: string;
};

type CallRow = {
  id: number;
  reference: string;
  name: string;
  topic: string | null;
  status: string;
  scheduled_at: string | null;
};

type Stats = {
  open_cases: number;
  max_cases: number;
  total_cases: number;
  completed_cases: number;
  clients: number;
  documents_to_review: number;
  sla_breached: number;
  sla_at_risk: number;
  calls_upcoming: number;
};

const STATUS_TONE: Record<string, string> = { active: "green", inactive: "gray", suspended: "red" };

const VERIFICATION_LABEL: Record<VerificationStatus, string> = {
  pending: "Pending review",
  verified: "Verified",
  rejected: "Changes requested",
};

const VERIFICATION_TONE: Record<VerificationStatus, string> = {
  pending: "gold",
  verified: "green",
  rejected: "red",
};

const CASE_STATUS_LABEL: Record<string, string> = {
  pending_payment: "Awaiting payment",
  in_progress: "In progress",
  completed: "Completed",
  cancelled: "Cancelled",
};

const CASE_STATUS_TONE: Record<string, string> = {
  pending_payment: "gold",
  in_progress: "blue",
  completed: "green",
  cancelled: "gray",
};

const SLA_LABEL: Record<string, string> = { on_track: "On track", at_risk: "At risk", breached: "Breached" };
const SLA_TONE: Record<string, string> = { on_track: "green", at_risk: "gold", breached: "red" };

const CALL_TONE: Record<string, string> = {
  pending: "gold",
  assigned: "blue",
  completed: "green",
  cancelled: "gray",
};

const KYC_TONE: Record<string, string> = {
  pending: "gray",
  submitted: "gold",
  verified: "green",
  rejected: "red",
};

function formatDate(value: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

function formatDateTime(value: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function statCard(label: string, value: string | number, accent?: string) {
  return (
    <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white px-3 py-2.5 md:px-4 md:py-3.5">
      <div className="text-[10px] uppercase tracking-wide text-[#0A1F1C]/40 md:text-[11px]">{label}</div>
      <div className="mt-0.5 truncate text-lg font-semibold md:mt-1 md:text-[22px]" style={accent ? { color: accent } : undefined}>
        {value}
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">{label}</div>
      <div className="mt-0.5 text-[13px] text-[#0A1F1C] md:mt-1 md:text-[14px]">{children ?? "—"}</div>
    </div>
  );
}

function SectionCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-3 md:p-4">
      <div className="mb-3 text-[13.5px] font-semibold text-[#0A1F1C]">{title}</div>
      {children}
    </div>
  );
}

export default function AdvisorShow({
  advisor,
  cases,
  clients,
  calls,
  stats,
}: {
  advisor: Advisor;
  cases: CaseRow[];
  clients: ClientRow[];
  calls: CallRow[];
  stats: Stats;
}) {
  const name = advisor.user?.name ?? advisor.reference;
  const verification = (advisor.verification_status ?? "pending") as VerificationStatus;

  function verifyAdvisor() {
    router.patch(route("admin.advisors.verify", advisor.id), {}, { preserveScroll: true });
  }

  function rejectAdvisor() {
    const verification_notes = window.prompt("What should this advisor fix before their profile is verified?");
    if (!verification_notes) return;
    router.patch(route("admin.advisors.reject", advisor.id), { verification_notes }, { preserveScroll: true });
  }

  return (
    <>
      <Head title={name} />

      <div className="mb-3 md:mb-4">
        <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">{name}</h1>
        <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
          {[advisor.user?.email, advisor.title].filter(Boolean).join(" · ")}
        </p>
      </div>

      <div className="mb-4">
        <Link href={route("admin.advisors.index")} className="text-[13px] font-semibold text-[#0A1F1C]/60 hover:text-[#0A1F1C]">
          ← Back to advisors
        </Link>
      </div>

      {/* Stats */}
      <div className="mb-4 grid grid-cols-3 gap-2 md:mb-5 md:gap-3 lg:grid-cols-6">
        {statCard("Caseload", `${stats.open_cases} / ${stats.max_cases}`, stats.open_cases >= stats.max_cases ? "#B3401F" : undefined)}
        {statCard("Total cases", stats.total_cases)}
        {statCard("Completed", stats.completed_cases, "#0B6E4F")}
        {statCard("Clients", stats.clients, "#373461")}
        {statCard("Documents to review", stats.documents_to_review, "#8a6d16")}
        {statCard("Upcoming calls", stats.calls_upcoming)}
      </div>

      {(stats.sla_breached > 0 || stats.sla_at_risk > 0) && (
        <div className="mb-5 flex flex-wrap gap-2">
          {stats.sla_breached > 0 && (
            <div className="rounded-xl border border-[#B3401F]/30 bg-[#FBEEE9] px-3 py-2 text-[12.5px] text-[#B3401F]">
              {stats.sla_breached} open case{stats.sla_breached === 1 ? "" : "s"} past SLA.
            </div>
          )}
          {stats.sla_at_risk > 0 && (
            <div className="rounded-xl border border-[#C9A227]/30 bg-[#FBF3E1] px-3 py-2 text-[12.5px] text-[#8A6D1D]">
              {stats.sla_at_risk} open case{stats.sla_at_risk === 1 ? "" : "s"} at risk of missing SLA.
            </div>
          )}
        </div>
      )}

      {/* Profile */}
      <div className="mb-5 rounded-2xl border border-[#0A1F1C]/8 bg-white p-4 md:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {advisor.photo_url ? (
              <img src={advisor.photo_url} alt="" className="h-12 w-12 rounded-full object-cover" />
            ) : (
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#373461]/10 text-[16px] font-semibold text-[#373461]">
                {name.charAt(0).toUpperCase()}
              </div>
            )}
            <div>
              <div className="text-[18px] font-semibold text-[#0A1F1C]">{name}</div>
              <div className="text-[13px] text-[#0A1F1C]/50">
                {advisor.reference} · Added {formatDate(advisor.created_at)}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge label={VERIFICATION_LABEL[verification]} tone={VERIFICATION_TONE[verification]} />
            <StatusBadge label={advisor.status} tone={STATUS_TONE[advisor.status]} />
            {verification !== "verified" && (
              <button
                onClick={verifyAdvisor}
                className="rounded-lg bg-[#373461] px-3 py-1.5 text-[12.5px] font-semibold text-white hover:bg-[#373461]/90"
              >
                Verify
              </button>
            )}
            {verification === "pending" && (
              <button
                onClick={rejectAdvisor}
                className="rounded-lg border border-[#B3401F]/30 px-3 py-1.5 text-[12.5px] font-semibold text-[#B3401F] hover:bg-[#FBEEE9]"
              >
                Request changes
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-[#0A1F1C]/8 pt-4 md:gap-6 md:pt-6 sm:grid-cols-3">
          <Field label="Email">{advisor.user?.email}</Field>
          <Field label="Title">{advisor.title}</Field>
          <Field label="Department">{advisor.department}</Field>
          <Field label="Location">{advisor.location}</Field>
          <Field label="Max cases">{advisor.max_cases}</Field>
          <Field label="Last seen">{formatDateTime(advisor.last_seen_at)}</Field>
          <Field label="Profile submitted">{formatDate(advisor.profile_submitted_at)}</Field>
          <Field label="Verified by">
            {advisor.verified_at ? `${advisor.verified_by?.name ?? "—"} on ${formatDate(advisor.verified_at)}` : "—"}
          </Field>
          <Field label="CV / certification">
            {advisor.document_path ? (
              <a
                href={route("admin.advisors.document", advisor.id)}
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-[#373461] hover:underline"
              >
                {advisor.document_original_name ?? "View file"}
              </a>
            ) : (
              "—"
            )}
          </Field>
        </div>

        {advisor.bio && (
          <div className="mt-6 border-t border-[#0A1F1C]/8 pt-6">
            <div className="text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">Bio</div>
            <p className="mt-1 whitespace-pre-line text-[14px] text-[#0A1F1C]/80">{advisor.bio}</p>
          </div>
        )}

        {verification === "rejected" && advisor.verification_notes && (
          <div className="mt-6 border-t border-[#0A1F1C]/8 pt-6">
            <div className="text-[11px] uppercase tracking-wide text-[#B3401F]">Sent back for changes</div>
            <p className="mt-1 text-[14px] text-[#0A1F1C]/80">{advisor.verification_notes}</p>
          </div>
        )}
      </div>

      {/* Cases */}
      <div className="mb-5">
        <SectionCard title="Cases & orders">
          {cases.length === 0 ? (
            <p className="text-[13px] text-[#0A1F1C]/40">No cases or orders have been assigned to this advisor yet.</p>
          ) : (
            <div className="overflow-hidden rounded-xl border border-[#0A1F1C]/8">
              <ResponsiveTable className="text-[13px]">
                <thead className="bg-[#0A1F1C]/[0.02] text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">
                  <tr>
                    <th className="px-3 py-2">Case</th>
                    <th className="px-3 py-2">Client</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">SLA</th>
                    <th className="px-3 py-2 text-right">Docs to review</th>
                    <th className="px-3 py-2">Assigned</th>
                  </tr>
                </thead>
                <tbody>
                  {cases.map((c) => (
                    <tr key={c.key} className="border-t border-[#0A1F1C]/6">
                      <td data-cell="title" className="px-3 py-2">
                        <Link href={c.url} className="font-medium text-[#0A1F1C] hover:text-[#373461] hover:underline">
                          {c.reference ?? "—"}
                        </Link>
                        <div data-rt-sub className="text-[11px] text-[#0A1F1C]/40">
                          {[c.kind === "engagement" ? "Business Registration" : "Service Order", c.service_name]
                            .filter(Boolean)
                            .join(" · ")}
                        </div>
                      </td>
                      <td data-cell="meta" data-label="Client" className="px-3 py-2 text-[#0A1F1C]/70">{c.client_name ?? "—"}</td>
                      <td data-cell="status" className="px-3 py-2">
                        <StatusBadge label={CASE_STATUS_LABEL[c.status] ?? c.status} tone={CASE_STATUS_TONE[c.status] ?? "gray"} />
                      </td>
                      <td data-cell="meta" data-label="SLA" className="px-3 py-2">
                        {c.sla_status ? <StatusBadge label={SLA_LABEL[c.sla_status]} tone={SLA_TONE[c.sla_status]} /> : "—"}
                      </td>
                      <td data-cell="meta" data-label="Docs to review" className="px-3 py-2 text-right text-[#0A1F1C]/80">
                        {c.documents_pending}
                      </td>
                      <td data-cell="meta" data-label="Assigned" className="px-3 py-2 text-[#0A1F1C]/60">{formatDate(c.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </ResponsiveTable>
            </div>
          )}
        </SectionCard>
      </div>

      {/* Clients */}
      <div className="mb-5">
        <SectionCard title="Clients">
          {clients.length === 0 ? (
            <p className="text-[13px] text-[#0A1F1C]/40">This advisor has no clients yet.</p>
          ) : (
            <div className="overflow-hidden rounded-xl border border-[#0A1F1C]/8">
              <ResponsiveTable className="text-[13px]">
                <thead className="bg-[#0A1F1C]/[0.02] text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">
                  <tr>
                    <th className="px-3 py-2">Client</th>
                    <th className="px-3 py-2">KYC</th>
                    <th className="px-3 py-2">Relationship</th>
                  </tr>
                </thead>
                <tbody>
                  {clients.map((c) => (
                    <tr key={c.id} className="border-t border-[#0A1F1C]/6">
                      <td data-cell="title" className="px-3 py-2">
                        <div className="text-[11px] font-medium text-[#0A1F1C]/40">{c.reference}</div>
                        <Link href={c.url} className="font-medium text-[#0A1F1C] hover:text-[#373461] hover:underline">
                          {c.name}
                        </Link>
                        <div data-rt-sub className="text-[11px] text-[#0A1F1C]/40">{c.email ?? "—"}</div>
                      </td>
                      <td data-cell="status" className="px-3 py-2">
                        {c.kyc_status ? <StatusBadge label={c.kyc_status} tone={KYC_TONE[c.kyc_status] ?? "gray"} /> : "—"}
                      </td>
                      <td data-cell="meta" data-label="Relationship" className="px-3 py-2 text-[#0A1F1C]/70">
                        {c.is_primary ? "Primary advisor" : "Works on their orders"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </ResponsiveTable>
            </div>
          )}
        </SectionCard>
      </div>

      {/* Calls */}
      <div>
        <SectionCard title="Calls">
          {calls.length === 0 ? (
            <p className="text-[13px] text-[#0A1F1C]/40">No calls have been booked with this advisor.</p>
          ) : (
            <div className="overflow-hidden rounded-xl border border-[#0A1F1C]/8">
              <ResponsiveTable className="text-[13px]">
                <thead className="bg-[#0A1F1C]/[0.02] text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">
                  <tr>
                    <th className="px-3 py-2">Caller</th>
                    <th className="px-3 py-2">Topic</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Scheduled</th>
                  </tr>
                </thead>
                <tbody>
                  {calls.map((c) => (
                    <tr key={c.id} className="border-t border-[#0A1F1C]/6">
                      <td data-cell="title" className="px-3 py-2">
                        <div className="font-medium text-[#0A1F1C]">{c.name}</div>
                        <div data-rt-sub className="text-[11px] text-[#0A1F1C]/40">{c.reference}</div>
                      </td>
                      <td data-cell="meta" data-label="Topic" className="px-3 py-2 text-[#0A1F1C]/70">{c.topic ?? "—"}</td>
                      <td data-cell="status" className="px-3 py-2">
                        <StatusBadge label={c.status} tone={CALL_TONE[c.status] ?? "gray"} />
                      </td>
                      <td data-cell="meta" data-label="Scheduled" className="px-3 py-2 text-[#0A1F1C]/60">{formatDateTime(c.scheduled_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </ResponsiveTable>
            </div>
          )}
        </SectionCard>
      </div>
    </>
  );
}

AdvisorShow.layout = {
  breadcrumbs: [
    { title: "Advisors", href: "/admin/advisors" },
    { title: "Advisor details", href: "#" },
  ],
};
