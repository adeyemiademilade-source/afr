import { Head, router, useForm } from "@inertiajs/react";
import { useState } from "react";
import { route } from "ziggy-js";
import { AlertTriangle, CheckCircle2, Copy, ExternalLink, Fingerprint, Settings, ShieldAlert, XCircle } from "lucide-react";
import { PROVIDERS, providerLabel } from "@/lib/cac-name-search";

import Modal from "@/components/admin/modal";
import Pagination from "@/components/admin/pagination";
import ResponsiveTable from "@/components/responsive-table";
import StatusBadge from "@/components/admin/status-badge";

type CheckType = "bvn" | "nin" | "tin";

interface Matches {
  name: boolean | null;
  dob: boolean | null;
}

interface Row {
  id: number;
  type: CheckType;
  type_label: string;
  identifier_masked: string;
  status: string;
  provider: string;
  reused: boolean;
  matches: Matches | null;
  message: string | null;
  client: { id: number; reference: string; name: string } | null;
  by: string | null;
  created_at: string;
}

interface Detail extends Row {
  result: Record<string, string | null> | null;
  raw_response: Record<string, unknown> | null;
  submitted: Record<string, string | null> | null;
  http_status: number | null;
  cost: number | null;
  notes: string | null;
  consent_confirmed_at: string | null;
}

interface Paginated<T> {
  data: T[];
  from: number | null;
  to: number | null;
  total: number;
  last_page: number;
  links: { url: string | null; label: string; active: boolean }[];
}

interface Filters {
  type?: string;
  status?: string;
  search?: string;
  from?: string;
  to?: string;
}

interface IndexProps {
  verifications: Paginated<Row>;
  filters: Filters;
  selected: Detail | null;
  stats: { total: number; positive: number; not_found: number; failed: number };
  scope: "mine" | "all";
  provider: { configured: boolean; bvn: boolean; nin: boolean };
  tinPortalUrl: string;
  canLinkClients: boolean;
  canRun: boolean;
  settings: KycSettingsData | null;
}

interface KycSettingsData {
  prices: Partial<Record<"bvn" | "nin", number>>;
  wallet_provider: string;
}

const FIELD =
  "w-full rounded-xl border border-[#0A1F1C]/12 bg-white px-2.5 py-1.5 text-[12.5px] text-[#0A1F1C] md:px-3.5 md:py-2 md:text-[13.5px] focus:border-[#373461] focus:outline-none focus:ring-1 focus:ring-[#373461]/20";
const LABEL = "mb-1 block text-[11px] font-semibold uppercase tracking-wide text-[#0A1F1C]/45";
const BUTTON =
  "rounded-xl bg-[#373461] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#373461]/90 disabled:opacity-50";

const STATUS_META: Record<string, { label: string; tone: string }> = {
  verified: { label: "Verified", tone: "green" },
  manual_valid: { label: "Valid (portal)", tone: "green" },
  not_found: { label: "Not found", tone: "red" },
  manual_invalid: { label: "Invalid (portal)", tone: "red" },
  failed: { label: "Lookup failed", tone: "gold" },
};

const DETAIL_LABELS: Record<string, string> = {
  first_name: "First name",
  middle_name: "Middle name",
  last_name: "Last name",
  date_of_birth: "Date of birth",
  gender: "Gender",
  phone: "Phone",
  registered_name: "Name on portal",
  format: "TIN format",
  expected_name: "Name we expected",
};

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });

// Mirrors App\Support\Kyc::tinFormat() so the operator gets instant feedback;
// the server is the one that actually records it. Shape only — a well-formed
// TIN can still not exist, which is why the portal step is there.
function tinShape(raw: string): { ok: boolean; kind: string; note: string } | null {
  const tin = raw.replace(/\s+/g, "");
  if (tin === "") return null;
  if (/^\d{10}$/.test(tin)) return { ok: true, kind: "JTB (10 digits)", note: "Matches the 10-digit JTB format." };
  if (/^\d{8}-\d{4}$/.test(tin)) return { ok: true, kind: "FIRS (8-4)", note: "Matches the older FIRS 8-digit-dash-4-digit format." };
  if (/^\d{12}$/.test(tin)) return { ok: true, kind: "FIRS (12 digits)", note: "Looks like a FIRS TIN written without the dash." };
  if (/^\d{11}$/.test(tin)) return { ok: true, kind: "11 digits", note: "Same length as a NIN — individuals may be identified by NIN-based TINs. Check it on the portal." };
  return { ok: false, kind: "Unusual", note: "Not one of the usual TIN formats. Re-check how it was typed, then confirm on the portal." };
}

function MatchChip({ label, value }: { label: string; value: boolean | null | undefined }) {
  if (value === null || value === undefined) {
    return <span className="rounded-full bg-[#F1F1EF] px-2.5 py-1 text-[11px] font-semibold text-[#0A1F1C]/50">{label}: not compared</span>;
  }
  return value ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-[#EAE9F4] px-2.5 py-1 text-[11px] font-semibold text-[#373461]">
      <CheckCircle2 size={12} /> {label} matches
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full bg-[#FBEEE9] px-2.5 py-1 text-[11px] font-semibold text-[#B3401F]">
      <XCircle size={12} /> {label} does not match
    </span>
  );
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white px-3 py-2.5 md:p-4">
      <div className="text-[10px] font-medium uppercase tracking-wide text-[#0A1F1C]/40 md:text-[11px]">{label}</div>
      <div className="mt-1 text-lg font-semibold text-[#0A1F1C] md:mt-2 md:text-[20px]">{value.toLocaleString()}</div>
    </div>
  );
}

function LookupForm({ type, enabled, canRun, canLinkClients }: { type: "bvn" | "nin"; enabled: boolean; canRun: boolean; canLinkClients: boolean }) {
  const label = type.toUpperCase();
  const form = useForm({
    type,
    identifier: "",
    first_name: "",
    last_name: "",
    date_of_birth: "",
    client_reference: "",
    notes: "",
    consent: false,
    fresh: false,
  });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    form.transform((data) => ({ ...data, type }));
    form.post(route("admin.kyc-verifications.lookup"), {
      preserveScroll: true,
      onSuccess: () => form.reset("identifier", "first_name", "last_name", "date_of_birth", "client_reference", "notes", "consent", "fresh"),
    });
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      {!enabled && (
        <p className="rounded-xl bg-[#FBF3E1] px-3 py-2 text-[12.5px] text-[#8A6D1D]">
          No endpoint path is configured for {label} lookups (see config/kyc.php).
        </p>
      )}

      <div>
        <label className={LABEL} htmlFor={`${type}-identifier`}>{label} (11 digits)</label>
        <input
          id={`${type}-identifier`}
          value={form.data.identifier}
          onChange={(e) => form.setData("identifier", e.target.value.replace(/[^\d]/g, "").slice(0, 11))}
          inputMode="numeric"
          autoComplete="off"
          placeholder="12345678901"
          className={FIELD}
        />
        {form.errors.identifier && <p className="mt-1 text-[12px] text-[#B3401F]">{form.errors.identifier}</p>}
      </div>

      <fieldset className="rounded-2xl border border-[#0A1F1C]/8 p-3">
        <legend className="px-1 text-[11px] font-semibold uppercase tracking-wide text-[#0A1F1C]/45">Compare against (optional)</legend>
        <div className="grid gap-3 md:grid-cols-3">
          <div>
            <label className={LABEL} htmlFor={`${type}-first`}>First name</label>
            <input id={`${type}-first`} value={form.data.first_name} onChange={(e) => form.setData("first_name", e.target.value)} className={FIELD} />
            {form.errors.first_name && <p className="mt-1 text-[12px] text-[#B3401F]">{form.errors.first_name}</p>}
          </div>
          <div>
            <label className={LABEL} htmlFor={`${type}-last`}>Last name</label>
            <input id={`${type}-last`} value={form.data.last_name} onChange={(e) => form.setData("last_name", e.target.value)} className={FIELD} />
            {form.errors.last_name && <p className="mt-1 text-[12px] text-[#B3401F]">{form.errors.last_name}</p>}
          </div>
          <div>
            <label className={LABEL} htmlFor={`${type}-dob`}>Date of birth</label>
            <input id={`${type}-dob`} type="date" value={form.data.date_of_birth} onChange={(e) => form.setData("date_of_birth", e.target.value)} className={FIELD} />
            {form.errors.date_of_birth && <p className="mt-1 text-[12px] text-[#B3401F]">{form.errors.date_of_birth}</p>}
          </div>
        </div>
        <p className="mt-2 text-[11.5px] text-[#0A1F1C]/45">Names are compared in any order and ignore middle names; the result shows whether they match.</p>
      </fieldset>

      <div className="grid gap-3 md:grid-cols-2">
        {canLinkClients && (
          <div>
            <label className={LABEL} htmlFor={`${type}-client`}>Client reference (optional)</label>
            <input id={`${type}-client`} value={form.data.client_reference} onChange={(e) => form.setData("client_reference", e.target.value)} placeholder="CLT-014" className={FIELD} />
            {form.errors.client_reference && <p className="mt-1 text-[12px] text-[#B3401F]">{form.errors.client_reference}</p>}
          </div>
        )}
        <div>
          <label className={LABEL} htmlFor={`${type}-notes`}>Note (optional)</label>
          <input id={`${type}-notes`} value={form.data.notes} onChange={(e) => form.setData("notes", e.target.value)} className={FIELD} />
        </div>
      </div>

      <label className="flex items-start gap-2 text-[12.5px] text-[#0A1F1C]/75">
        <input type="checkbox" checked={form.data.consent} onChange={(e) => form.setData("consent", e.target.checked)} className="mt-0.5" />
        <span>The person has consented to us checking their {label}.</span>
      </label>
      {form.errors.consent && <p className="text-[12px] text-[#B3401F]">{form.errors.consent}</p>}

      <label className="flex items-start gap-2 text-[12px] text-[#0A1F1C]/55">
        <input type="checkbox" checked={form.data.fresh} onChange={(e) => form.setData("fresh", e.target.checked)} className="mt-0.5" />
        <span>Always call the provider (skip a result from the last few hours — costs an API call).</span>
      </label>

      <button type="submit" disabled={form.processing || !enabled || !canRun || form.data.identifier.length !== 11} className={BUTTON}>
        {form.processing ? "Checking…" : `Verify ${label}`}
      </button>
    </form>
  );
}

function TinPanel({ portalUrl, canLinkClients, canRun }: { portalUrl: string; canLinkClients: boolean; canRun: boolean }) {
  const form = useForm({
    identifier: "",
    outcome: "valid",
    registered_name: "",
    expected_name: "",
    client_reference: "",
    notes: "",
  });
  const [copied, setCopied] = useState(false);
  const shape = tinShape(form.data.identifier);

  async function copyTin() {
    try {
      await navigator.clipboard.writeText(form.data.identifier.trim());
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard can be blocked; the TIN is still on screen */
    }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    form.post(route("admin.kyc-verifications.record-tin"), {
      preserveScroll: true,
      onSuccess: () => form.reset("identifier", "registered_name", "expected_name", "client_reference", "notes"),
    });
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <p className="rounded-xl bg-[#EAF1FB] px-3 py-2 text-[12.5px] leading-snug text-[#1D4ED8]">
        There is no free API for TIN lookups. The official JTB portal is free: check the TIN there, then record what it showed so the check is logged.
      </p>

      <div>
        <label className={LABEL} htmlFor="tin-identifier">1 · TIN</label>
        <input id="tin-identifier" value={form.data.identifier} onChange={(e) => form.setData("identifier", e.target.value)} autoComplete="off" placeholder="1234567890 or 12345678-0001" className={FIELD} />
        {shape && (
          <p className={`mt-1 flex items-start gap-1 text-[12px] ${shape.ok ? "text-[#373461]" : "text-[#8A6D1D]"}`}>
            {shape.ok ? <CheckCircle2 size={13} className="mt-0.5 shrink-0" /> : <AlertTriangle size={13} className="mt-0.5 shrink-0" />}
            <span><span className="font-semibold">{shape.kind}.</span> {shape.note} This only checks the format, not that the TIN exists.</span>
          </p>
        )}
        {form.errors.identifier && <p className="mt-1 text-[12px] text-[#B3401F]">{form.errors.identifier}</p>}
      </div>

      <div>
        <span className={LABEL}>2 · Check it on the JTB portal</span>
        <div className="flex flex-wrap gap-2">
          <a href={portalUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-xl border border-[#0A1F1C]/12 bg-white px-3 py-2 text-[13px] font-semibold text-[#373461] hover:bg-[#373461]/5">
            <ExternalLink size={14} /> Open TIN portal
          </a>
          <button type="button" onClick={copyTin} disabled={!form.data.identifier.trim()} className="inline-flex items-center gap-1.5 rounded-xl border border-[#0A1F1C]/12 bg-white px-3 py-2 text-[13px] font-semibold text-[#0A1F1C]/70 hover:bg-[#0A1F1C]/[0.03] disabled:opacity-40">
            <Copy size={14} /> {copied ? "Copied" : "Copy TIN"}
          </button>
        </div>
      </div>

      <div>
        <span className={LABEL}>3 · What did the portal show?</span>
        <div className="flex flex-wrap gap-4 text-[13px] text-[#0A1F1C]/80">
          <label className="flex items-center gap-1.5">
            <input type="radio" name="tin-outcome" checked={form.data.outcome === "valid"} onChange={() => form.setData("outcome", "valid")} /> A record exists (valid)
          </label>
          <label className="flex items-center gap-1.5">
            <input type="radio" name="tin-outcome" checked={form.data.outcome === "invalid"} onChange={() => form.setData("outcome", "invalid")} /> No record / invalid
          </label>
        </div>
        {form.errors.outcome && <p className="mt-1 text-[12px] text-[#B3401F]">{form.errors.outcome}</p>}
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <div>
          <label className={LABEL} htmlFor="tin-registered">Name shown on the portal</label>
          <input id="tin-registered" value={form.data.registered_name} onChange={(e) => form.setData("registered_name", e.target.value)} className={FIELD} />
        </div>
        <div>
          <label className={LABEL} htmlFor="tin-expected">Name we expect</label>
          <input id="tin-expected" value={form.data.expected_name} onChange={(e) => form.setData("expected_name", e.target.value)} placeholder="Defaults to the linked client's name" className={FIELD} />
        </div>
        {canLinkClients && (
          <div>
            <label className={LABEL} htmlFor="tin-client">Client reference (optional)</label>
            <input id="tin-client" value={form.data.client_reference} onChange={(e) => form.setData("client_reference", e.target.value)} placeholder="CLT-014" className={FIELD} />
            {form.errors.client_reference && <p className="mt-1 text-[12px] text-[#B3401F]">{form.errors.client_reference}</p>}
          </div>
        )}
        <div>
          <label className={LABEL} htmlFor="tin-notes">Note (optional)</label>
          <input id="tin-notes" value={form.data.notes} onChange={(e) => form.setData("notes", e.target.value)} className={FIELD} />
        </div>
      </div>

      <button type="submit" disabled={form.processing || !canRun || !form.data.identifier.trim()} className={BUTTON}>
        {form.processing ? "Saving…" : "Record TIN check"}
      </button>
    </form>
  );
}

function KycSettingsForm({ settings, onDone }: { settings: KycSettingsData; onDone: () => void }) {
  const form = useForm({
    prices: {
      bvn: settings.prices?.bvn !== undefined ? String(settings.prices.bvn) : "",
      nin: settings.prices?.nin !== undefined ? String(settings.prices.nin) : "",
    },
    wallet_provider: settings.wallet_provider,
    backfill: false,
  });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    form.patch(route("admin.kyc-verifications.update-settings"), { preserveScroll: true, onSuccess: onDone });
  }

  return (
    <form onSubmit={submit} className="space-y-4 text-[13px]">
      <p className="text-[12.5px] leading-snug text-[#0A1F1C]/55">
        What one successful lookup costs. Each billed lookup is booked in Accounting as an API expense and drawn from the wallet below. Failed, no-match and reused lookups are not billed. Leave a price blank for no charge.
      </p>

      <div className="grid gap-2.5 sm:grid-cols-2">
        {([["bvn", "BVN"], ["nin", "NIN"]] as const).map(([type, label]) => (
          <div key={type} className="rounded-xl border border-[#0A1F1C]/10 p-3">
            <label className={LABEL} htmlFor={`kyc-price-${type}`}>{label} · price per successful call (₦)</label>
            <input
              id={`kyc-price-${type}`}
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              value={form.data.prices[type]}
              onChange={(e) => form.setData("prices", { ...form.data.prices, [type]: e.target.value })}
              placeholder="Not set"
              className={FIELD}
            />
            {form.errors[`prices.${type}` as keyof typeof form.errors] && (
              <p className="mt-1 text-[12px] text-[#B3401F]">{form.errors[`prices.${type}` as keyof typeof form.errors]}</p>
            )}
          </div>
        ))}
      </div>

      <div>
        <label className={LABEL} htmlFor="kyc-wallet">Wallet these lookups are paid from</label>
        <select id="kyc-wallet" value={form.data.wallet_provider} onChange={(e) => form.setData("wallet_provider", e.target.value)} className={FIELD}>
          {PROVIDERS.map((p) => (
            <option key={p} value={p}>{providerLabel(p)}</option>
          ))}
        </select>
        {form.errors.wallet_provider && <p className="mt-1 text-[12px] text-[#B3401F]">{form.errors.wallet_provider}</p>}
        <p className="mt-1 text-[11.5px] leading-snug text-[#0A1F1C]/40">
          Interswitch shares its wallet with the CAC name search. Pick another only if your BVN/NIN project is funded separately. Top-ups and reconciliation are under CAC name searches → Settings.
        </p>
      </div>

      <label className="flex items-center gap-2 text-[12.5px] text-[#0A1F1C]/60">
        <input type="checkbox" checked={form.data.backfill} onChange={(e) => form.setData("backfill", e.target.checked)} />
        Also price past successful lookups that have no cost yet
      </label>

      <button type="submit" disabled={form.processing} className={BUTTON}>
        {form.processing ? "Saving…" : "Save settings"}
      </button>
    </form>
  );
}

export default function Index({ verifications, filters, selected, stats, scope, provider, tinPortalUrl, canLinkClients, canRun, settings }: IndexProps) {
  const [tab, setTab] = useState<CheckType>("bvn");
  const [showSettings, setShowSettings] = useState(false);
  const [search, setSearch] = useState(filters.search ?? "");

  function applyFilters(next: Partial<Filters> = {}) {
    router.get(
      route("admin.kyc-verifications.index"),
      { search, type: filters.type ?? "", status: filters.status ?? "", from: filters.from ?? "", to: filters.to ?? "", ...next },
      { preserveState: true, preserveScroll: true, replace: true }
    );
  }

  function openDetail(id: number) {
    router.get(
      route("admin.kyc-verifications.index"),
      { search, type: filters.type ?? "", status: filters.status ?? "", from: filters.from ?? "", to: filters.to ?? "", view: id },
      { preserveState: true, preserveScroll: true, replace: true }
    );
  }

  function closeDetail() {
    router.get(
      route("admin.kyc-verifications.index"),
      { search, type: filters.type ?? "", status: filters.status ?? "", from: filters.from ?? "", to: filters.to ?? "" },
      { preserveState: true, preserveScroll: true, replace: true }
    );
  }

  const tabs: { id: CheckType; label: string }[] = [
    { id: "bvn", label: "BVN" },
    { id: "nin", label: "NIN" },
    { id: "tin", label: "TIN" },
  ];

  return (
    <>
      <Head title="KYC Verification" />

      <div className="mb-3 flex items-start justify-between gap-3 md:mb-5">
        <div>
          <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">KYC Verification</h1>
          <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
            Check a BVN, NIN or TIN.{" "}
            {scope === "mine" ? "You can see the checks you ran." : "Everyone's checks are listed below."} Full numbers are never saved.
          </p>
        </div>
        {settings && (
          <button
            onClick={() => setShowSettings(true)}
            className="flex shrink-0 items-center gap-1.5 rounded-xl border border-[#0A1F1C]/12 bg-white px-3 py-1.5 text-[12.5px] font-semibold text-[#0A1F1C]/70 hover:bg-[#0A1F1C]/[0.03] md:text-[13px]"
          >
            <Settings size={14} /> Pricing &amp; wallet
          </button>
        )}
      </div>

      {!canRun && (
        <div role="alert" className="mb-4 rounded-2xl border border-[#C07A16]/30 bg-[#FBF3E1] px-4 py-2.5 text-[12.5px] text-[#8A6D1D] md:text-[13px]">
          Your advisor profile is still being reviewed. You can see this page, but checks can only be run once an admin verifies your profile.
        </div>
      )}

      {canRun && !provider.configured && (
        <div role="alert" className="mb-4 flex items-start gap-2 rounded-2xl border border-[#B3401F]/30 bg-[#B3401F]/[0.05] px-4 py-2.5 text-[12.5px] text-[#8E2F14] md:text-[13px]">
          <ShieldAlert size={16} className="mt-0.5 shrink-0" />
          <span>
            Interswitch credentials are not set, so BVN and NIN lookups will fail. Add INTERSWITCH_KYC_CLIENT_ID and INTERSWITCH_KYC_CLIENT_SECRET (or the INTERSWITCH_ ones used for CAC) to .env. TIN recording still works.
          </span>
        </div>
      )}

      <div className="mb-4 grid grid-cols-2 gap-2 md:mb-5 md:grid-cols-4 md:gap-3">
        <StatCard label={scope === "mine" ? "My checks" : "Total checks"} value={stats.total} />
        <StatCard label="Verified / valid" value={stats.positive} />
        <StatCard label="Not found / invalid" value={stats.not_found} />
        <StatCard label="Lookups failed" value={stats.failed} />
      </div>

      <div className="mb-5 rounded-2xl border border-[#0A1F1C]/8 bg-white p-3 md:p-5">
        <div className="mb-4 flex gap-1 border-b border-[#0A1F1C]/8">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`-mb-px flex items-center gap-1.5 border-b-2 px-3 py-2 text-[13px] font-semibold ${
                tab === t.id ? "border-[#373461] text-[#373461]" : "border-transparent text-[#0A1F1C]/45 hover:text-[#0A1F1C]/70"
              }`}
            >
              <Fingerprint size={14} /> {t.label}
            </button>
          ))}
        </div>

        {tab === "bvn" && <LookupForm key="bvn" type="bvn" enabled={provider.bvn} canRun={canRun} canLinkClients={canLinkClients} />}
        {tab === "nin" && <LookupForm key="nin" type="nin" enabled={provider.nin} canRun={canRun} canLinkClients={canLinkClients} />}
        {tab === "tin" && <TinPanel portalUrl={tinPortalUrl} canLinkClients={canLinkClients} canRun={canRun} />}
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-2 md:mb-4 md:gap-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && applyFilters()}
          placeholder="Last 4 digits, client name or reference…"
          className={`${FIELD} md:max-w-xs`}
        />
        <select value={filters.type ?? ""} onChange={(e) => applyFilters({ type: e.target.value })} className={`${FIELD} md:w-auto`}>
          <option value="">All types</option>
          <option value="bvn">BVN</option>
          <option value="nin">NIN</option>
          <option value="tin">TIN</option>
        </select>
        <select value={filters.status ?? ""} onChange={(e) => applyFilters({ status: e.target.value })} className={`${FIELD} md:w-auto`}>
          <option value="">All results</option>
          {Object.entries(STATUS_META).map(([value, meta]) => (
            <option key={value} value={value}>{meta.label}</option>
          ))}
        </select>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white">
        <ResponsiveTable>
          <thead className="border-b border-[#0A1F1C]/8 bg-[#0A1F1C]/[0.02] text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">
            <tr>
              <th className="px-4 py-3">Number</th>
              <th className="px-4 py-3">Result</th>
              <th className="px-4 py-3">Client</th>
              <th className="px-4 py-3">Checked by</th>
              <th className="px-4 py-3">When</th>
            </tr>
          </thead>
          <tbody>
            {verifications.data.map((v) => {
              const meta = STATUS_META[v.status] ?? { label: v.status, tone: "gray" };
              return (
                <tr key={v.id} className="border-b border-[#0A1F1C]/6 last:border-0">
                  <td data-cell="title" className="px-4 py-3">
                    <button onClick={() => openDetail(v.id)} className="text-left font-medium text-[#0A1F1C] hover:text-[#373461] hover:underline">
                      {v.type_label} · {v.identifier_masked}
                    </button>
                    {v.reused && <div data-rt-sub className="text-[11.5px] text-[#0A1F1C]/40">Reused an earlier result</div>}
                  </td>
                  <td data-cell="status" className="px-4 py-3">
                    <StatusBadge label={meta.label} tone={meta.tone} />
                  </td>
                  <td data-cell="meta" data-label="Client" className="px-4 py-3 text-[#0A1F1C]/70">
                    {v.client ? `${v.client.name} (${v.client.reference})` : "—"}
                  </td>
                  <td data-cell="meta" data-label="By" className="px-4 py-3 text-[#0A1F1C]/70">{v.by ?? "—"}</td>
                  <td data-cell="meta" data-label="When" className="px-4 py-3 text-[#0A1F1C]/50">{formatDate(v.created_at)}</td>
                </tr>
              );
            })}
            {verifications.data.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-[13px] text-[#0A1F1C]/40">No checks yet.</td>
              </tr>
            )}
          </tbody>
        </ResponsiveTable>
      </div>

      <Pagination paginator={verifications} />

      {showSettings && settings && (
        <Modal title="BVN & NIN pricing and wallet" onClose={() => setShowSettings(false)}>
          <KycSettingsForm settings={settings} onDone={() => setShowSettings(false)} />
        </Modal>
      )}

      {selected && (
        <Modal title={`${selected.type_label} check`} onClose={closeDetail}>
          <div className="space-y-4 text-[13px]">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge label={(STATUS_META[selected.status] ?? { label: selected.status }).label} tone={(STATUS_META[selected.status] ?? { tone: "gray" }).tone} />
              <span className="font-mono text-[13px] text-[#0A1F1C]">{selected.identifier_masked}</span>
            </div>

            {selected.status === "failed" && (
              <p className="rounded-xl bg-[#FBF3E1] px-3 py-2 text-[12.5px] text-[#8A6D1D]">
                This is a lookup problem, not a verdict on the number: {selected.message ?? "the provider could not be reached or its reply was not understood."}
              </p>
            )}
            {selected.status !== "failed" && selected.message && <p className="text-[12.5px] text-[#0A1F1C]/60">{selected.message}</p>}

            {selected.matches && (selected.matches.name !== null || selected.matches.dob !== null) && (
              <div className="flex flex-wrap gap-2">
                <MatchChip label="Name" value={selected.matches.name} />
                <MatchChip label="Date of birth" value={selected.matches.dob} />
              </div>
            )}

            {selected.result && Object.keys(selected.result).length > 0 && (
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 rounded-2xl border border-[#0A1F1C]/8 p-3">
                {Object.entries(selected.result).map(([key, value]) =>
                  value ? (
                    <div key={key} className="contents">
                      <dt className="text-[11px] font-semibold uppercase tracking-wide text-[#0A1F1C]/40">{DETAIL_LABELS[key] ?? key}</dt>
                      <dd className="text-[#0A1F1C]">{value}</dd>
                    </div>
                  ) : null
                )}
              </dl>
            )}

            {selected.raw_response && (
              <details className="rounded-2xl border border-[#0A1F1C]/8 p-3">
                <summary className="cursor-pointer text-[11px] font-semibold uppercase tracking-wide text-[#0A1F1C]/40">
                  {selected.provider === "jtb_portal" ? "Recorded details (JSON)" : "Provider response (JSON)"}
                </summary>
                <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-all rounded-xl bg-[#0A1F1C]/[0.03] p-3 text-[11.5px] leading-relaxed text-[#0A1F1C]/80">
                  {JSON.stringify(selected.raw_response, null, 2)}
                </pre>
              </details>
            )}

            {selected.submitted && Object.keys(selected.submitted).length > 0 && (
              <div>
                <p className={LABEL}>You compared against</p>
                <p className="text-[#0A1F1C]/75">
                  {Object.entries(selected.submitted).map(([key, value]) => `${DETAIL_LABELS[key] ?? key}: ${value}`).join(" · ")}
                </p>
              </div>
            )}

            <div className="grid gap-1 text-[12px] text-[#0A1F1C]/50">
              {selected.client && <span>Client: {selected.client.name} ({selected.client.reference})</span>}
              <span>Checked by {selected.by ?? "—"} on {formatDate(selected.created_at)}{selected.provider === "jtb_portal" ? " (JTB portal, recorded by hand)" : " (Interswitch)"}</span>
              {selected.consent_confirmed_at && <span>Consent confirmed {formatDate(selected.consent_confirmed_at)}</span>}
              {selected.cost !== null && <span>Billed ₦{selected.cost.toLocaleString(undefined, { minimumFractionDigits: 2 })} (booked as an API expense)</span>}
              {selected.notes && <span>Note: {selected.notes}</span>}
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}

Index.layout = {
  breadcrumbs: [{ title: "KYC verification", href: "/admin/kyc-verifications" }],
};
