import { Head, Link, useForm } from "@inertiajs/react";
import { useState } from "react";
import { route } from "ziggy-js";
import { Eye, EyeOff, KeyRound } from "lucide-react";
import { FloatingInput, FloatingSelect } from "@/components/admin/floating-field";

type AdvisorOption = {
  id: number;
  title: string;
  verification_status: string;
  user: { id: number; name: string } | null;
};

const KYC_OPTIONS = ["pending", "submitted", "verified", "rejected"];

/** Browser-side generator for the "Generate" button — same shape as App\Support\TemporaryPassword. */
function generatePassword(length = 14) {
  const sets = ["ABCDEFGHJKLMNPQRSTUVWXYZ", "abcdefghijkmnopqrstuvwxyz", "23456789", "#$%&*+=?@"];
  const rand = (max: number) => {
    const buf = new Uint32Array(1);
    // Rejection sampling keeps the pick unbiased.
    const limit = Math.floor(0x100000000 / max) * max;
    do crypto.getRandomValues(buf);
    while (buf[0] >= limit);
    return buf[0] % max;
  };
  const pick = (s: string) => s[rand(s.length)];
  const all = sets.join("");
  const chars = sets.flatMap((s) => [pick(s), pick(s)]);
  while (chars.length < length) chars.push(pick(all));
  for (let i = chars.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

function Section({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-4 md:p-6">
      <div className="mb-4">
        <h2 className="text-[14px] font-semibold text-[#0A1F1C]">{title}</h2>
        {note && <p className="mt-0.5 text-[12px] text-[#0A1F1C]/50">{note}</p>}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
    </div>
  );
}

export default function Create({ advisors, passwordHint }: { advisors: AdvisorOption[]; passwordHint: string }) {
  const form = useForm({
    name: "",
    email: "",
    phone: "",
    date_of_birth: "",
    nationality: "",
    occupation: "",
    address: "",
    city: "",
    state: "",
    kyc_status: "pending",
    advisor_id: "",
    password: "",
    send_welcome: true,
  });
  const [showPassword, setShowPassword] = useState(false);

  const verifiedAdvisors = advisors.filter((a) => a.verification_status === "verified");

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    form.post(route("admin.clients.store"), {
      // Don't keep a typed password around in page state after a failed attempt.
      onError: () => setShowPassword(false),
    });
  }

  const set = (key: keyof typeof form.data) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    form.setData(key, e.target.value as never);

  return (
    <>
      <Head title="Add new client" />

      <div className="mb-3 md:mb-4">
        <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">Add new client</h1>
        <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
          Register a client on their behalf. They get a login straight away and are emailed how to sign in.
        </p>
      </div>

      <div className="mb-4">
        <Link href={route("admin.clients.index")} className="text-[13px] font-semibold text-[#0A1F1C]/60 hover:text-[#0A1F1C]">
          ← Back to clients
        </Link>
      </div>

      <form onSubmit={submit} className="space-y-4">
        <Section title="Personal details">
          <FloatingInput id="name" label="Full name *" value={form.data.name} onChange={set("name")} error={form.errors.name} required />
          <FloatingInput id="email" type="email" label="Email address *" value={form.data.email} onChange={set("email")} error={form.errors.email} required />
          <FloatingInput id="phone" label="Phone number" value={form.data.phone} onChange={set("phone")} error={form.errors.phone} />
          {/* A date input never shows a placeholder, so its label stays risen (like the selects). */}
          <div className="relative">
            <input
              id="date_of_birth"
              type="date"
              value={form.data.date_of_birth}
              onChange={set("date_of_birth")}
              max={new Date().toISOString().slice(0, 10)}
              className={`w-full rounded-lg border bg-white px-3 pb-2 pt-5 text-[13.5px] text-[#0A1F1C] transition focus:outline-none focus:ring-1 ${
                form.errors.date_of_birth
                  ? "border-[#B3401F] focus:border-[#B3401F] focus:ring-[#B3401F]/25"
                  : "border-[#0A1F1C]/12 focus:border-[#373461] focus:ring-[#373461]/20"
              }`}
            />
            <label htmlFor="date_of_birth" className="pointer-events-none absolute left-3 top-2 text-[11px] text-[#0A1F1C]/50">
              Date of birth
            </label>
            {form.errors.date_of_birth && <p className="mt-1 text-[11px] text-[#B3401F]">{form.errors.date_of_birth}</p>}
          </div>
          <FloatingInput id="nationality" label="Nationality" value={form.data.nationality} onChange={set("nationality")} error={form.errors.nationality} />
          <FloatingInput id="occupation" label="Occupation" value={form.data.occupation} onChange={set("occupation")} error={form.errors.occupation} />
        </Section>

        <Section title="Address">
          <div className="sm:col-span-2">
            <FloatingInput id="address" label="Street address" value={form.data.address} onChange={set("address")} error={form.errors.address} />
          </div>
          <FloatingInput id="city" label="City" value={form.data.city} onChange={set("city")} error={form.errors.city} />
          <FloatingInput id="state" label="State" value={form.data.state} onChange={set("state")} error={form.errors.state} />
        </Section>

        <Section title="Account set-up" note="How we know them, and who looks after them.">
          <FloatingSelect id="kyc_status" label="KYC status" value={form.data.kyc_status} onChange={set("kyc_status")} error={form.errors.kyc_status}>
            {KYC_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </FloatingSelect>
          <FloatingSelect id="advisor_id" label="Primary advisor" value={form.data.advisor_id} onChange={set("advisor_id")} error={form.errors.advisor_id}>
            <option value="">Unassigned</option>
            {verifiedAdvisors.map((a) => (
              <option key={a.id} value={a.id}>
                {a.user?.name} — {a.title}
              </option>
            ))}
          </FloatingSelect>
        </Section>

        <Section title="Sign-in" note="The client can change their password at any time from their portal (Settings → Security).">
          <div className="sm:col-span-2">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <FloatingInput
                  id="password"
                  type={showPassword ? "text" : "password"}
                  label="Password (leave blank to generate one)"
                  value={form.data.password}
                  onChange={set("password")}
                  error={form.errors.password}
                  autoComplete="new-password"
                />
              </div>
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                title={showPassword ? "Hide password" : "Show password"}
                className="mt-0.5 rounded-lg border border-[#0A1F1C]/12 bg-white p-3 text-[#0A1F1C]/60 hover:bg-[#0A1F1C]/[0.03]"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
              <button
                type="button"
                onClick={() => {
                  form.setData("password", generatePassword());
                  setShowPassword(true);
                }}
                className="mt-0.5 flex items-center gap-1.5 rounded-lg border border-[#0A1F1C]/12 bg-white px-3 py-3 text-[12.5px] font-semibold text-[#0A1F1C]/70 hover:bg-[#0A1F1C]/[0.03]"
              >
                <KeyRound size={14} /> Generate
              </button>
            </div>
            <p className="mt-1 text-[11px] text-[#0A1F1C]/45">{passwordHint}</p>
          </div>

          <label className="flex items-start gap-2.5 sm:col-span-2">
            <input
              type="checkbox"
              checked={form.data.send_welcome}
              onChange={(e) => form.setData("send_welcome", e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-[#0A1F1C]/25 accent-[#373461]"
            />
            <span className="text-[13px] text-[#0A1F1C]/80">
              Email the client a welcome message with their sign-in details
              <span className="block text-[11.5px] text-[#0A1F1C]/45">
                It tells them their account is ready and that they can change their password from the client portal.
              </span>
            </span>
          </label>
        </Section>

        <div className="flex flex-wrap items-center justify-end gap-2">
          <Link
            href={route("admin.clients.index")}
            className="rounded-xl border border-[#0A1F1C]/12 bg-white px-4 py-2 text-[13px] font-semibold text-[#0A1F1C]/70 hover:bg-[#0A1F1C]/[0.03]"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={form.processing}
            className="rounded-xl bg-[#373461] px-5 py-2 text-[13px] font-semibold text-white hover:bg-[#373461]/90 disabled:opacity-60"
          >
            {form.processing ? "Creating…" : "Create client"}
          </button>
        </div>
      </form>
    </>
  );
}
