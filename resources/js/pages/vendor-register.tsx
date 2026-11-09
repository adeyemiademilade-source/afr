import { Head, Link, useForm } from '@inertiajs/react';
import { useState } from 'react';
import Header3 from '@/components/ui/header-3';
import CTAFooter from '@/components/ui/cta-footer';

/**
 * Formation — Become a vendor (step 1 of the vendor onboarding workflow).
 * Palette: #373461 · #0A1F1C
 *
 * Deliberately short: who you are, how to reach you, what you do and where,
 * and the documents that prove it. Posts to VendorRegistrationController.
 */

type ServiceTypeOption = { id: number; name: string };

const STEPS = [
  ['Register', 'Tell us about your business and expertise.'],
  ['Verification', 'We check your documents, licences and experience.'],
  ['Partnership agreement', 'Accept our service standards and terms.'],
  ['Activation', 'We map you to service categories and activate your profile.'],
];

const inputClass =
  'w-full rounded-lg border border-[#0A1F1C]/15 bg-white px-3 py-2.5 text-sm text-[#0A1F1C] focus:border-[#373461] focus:outline-none focus:ring-1 focus:ring-[#373461]/20';

function Field({
  label,
  error,
  hint,
  children,
}: {
  label: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-[12.5px] font-medium text-[#0A1F1C]/70">{label}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-[11.5px] text-[#0A1F1C]/45">{hint}</span>}
      {error && <span className="mt-1 block text-[12px] text-[#B3401F]">{error}</span>}
    </label>
  );
}

export default function VendorRegister({
  serviceTypes,
  maxDocuments,
}: {
  serviceTypes: ServiceTypeOption[];
  maxDocuments: number;
}) {
  const [files, setFiles] = useState<File[]>([]);

  const form = useForm({
    name: '',
    contact_name: '',
    email: '',
    phone: '',
    registration_number: '',
    service_type_ids: [] as number[],
    service_coverage: '',
    qualifications: '',
    documents: [] as File[],
    password: '',
    password_confirmation: '',
  });

  const errors = form.errors as Record<string, string | undefined>;
  // Laravel reports file/array errors per index ("documents.0"); surface the first.
  const documentsError =
    errors.documents ?? Object.entries(errors).find(([k]) => k.startsWith('documents.'))?.[1];

  function toggleType(id: number) {
    const current = form.data.service_type_ids;
    form.setData('service_type_ids', current.includes(id) ? current.filter((x) => x !== id) : [...current, id]);
  }

  function onFiles(list: FileList | null) {
    const picked = Array.from(list ?? []).slice(0, maxDocuments);
    setFiles(picked);
    form.setData('documents', picked);
  }

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    form.post('/become-a-vendor', { forceFormData: true });
  }

  return (
    <>
      <Head title="Become a vendor" />
      <Header3 />

      <section className="relative -mt-12 overflow-hidden bg-gradient-to-l from-[#262448] to-[#1c1a36] -skew-y-3 py-12 sm:py-16">
        <div className="skew-y-3 mx-auto max-w-3xl px-5 pt-10 text-center text-white">
          <p className="text-xs font-semibold uppercase tracking-widest text-white/60">Partner with us</p>
          <h1 className="mt-2 font-serif text-3xl font-semibold sm:text-4xl">Become a DASformation vendor</h1>
          <p className="mx-auto mt-3 max-w-xl text-sm text-white/75 sm:text-base">
            Join our network of vetted professionals and receive client work in your area of expertise.
          </p>
        </div>
      </section>

      <main className="bg-white py-10 sm:py-14">
        <div className="mx-auto grid max-w-5xl gap-8 px-5 lg:grid-cols-[1fr_280px]">
          <form onSubmit={submit} className="space-y-5 rounded-2xl bg-white p-5 shadow-[0_4px_24px_rgba(107,114,128,0.22)] sm:p-7">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Business or professional name" error={form.errors.name}>
                <input className={inputClass} value={form.data.name} onChange={(e) => form.setData('name', e.target.value)} required />
              </Field>
              <Field label="Contact person's name" error={form.errors.contact_name}>
                <input className={inputClass} value={form.data.contact_name} onChange={(e) => form.setData('contact_name', e.target.value)} required />
              </Field>
              <Field label="Email address" error={form.errors.email} hint="This is also your login.">
                <input type="email" className={inputClass} value={form.data.email} onChange={(e) => form.setData('email', e.target.value)} required />
              </Field>
              <Field label="Phone number" error={form.errors.phone}>
                <input className={inputClass} value={form.data.phone} onChange={(e) => form.setData('phone', e.target.value)} required />
              </Field>
              <Field label="Business registration number" error={form.errors.registration_number} hint="Where applicable.">
                <input className={inputClass} value={form.data.registration_number} onChange={(e) => form.setData('registration_number', e.target.value)} />
              </Field>
              <Field label="Operating location / service coverage" error={form.errors.service_coverage}>
                <input
                  className={inputClass}
                  placeholder="e.g. Lagos and Abuja, or nationwide (remote)"
                  value={form.data.service_coverage}
                  onChange={(e) => form.setData('service_coverage', e.target.value)}
                  required
                />
              </Field>
            </div>

            <div>
              <span className="mb-1 block text-[12.5px] font-medium text-[#0A1F1C]/70">Area(s) of expertise</span>
              <div className="flex flex-wrap gap-2">
                {serviceTypes.map((t) => {
                  const on = form.data.service_type_ids.includes(t.id);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggleType(t.id)}
                      className={`rounded-full border px-3 py-1.5 text-[12.5px] font-medium transition ${
                        on
                          ? 'border-[#373461] bg-[#373461] text-white'
                          : 'border-[#0A1F1C]/15 bg-white text-[#0A1F1C]/70 hover:border-[#373461]/50'
                      }`}
                    >
                      {t.name}
                    </button>
                  );
                })}
              </div>
              {(errors.service_type_ids) && <span className="mt-1 block text-[12px] text-[#B3401F]">{errors.service_type_ids}</span>}
            </div>

            <Field label="Relevant qualifications or licences" error={form.errors.qualifications} hint="Professional bodies, licence numbers, years of experience.">
              <textarea rows={4} className={inputClass} value={form.data.qualifications} onChange={(e) => form.setData('qualifications', e.target.value)} required />
            </Field>

            <Field
              label="Supporting documents"
              error={documentsError}
              hint={`Registration certificate, licences, CV. PDF, Word or image, up to 10MB each, max ${maxDocuments} files.`}
            >
              <input
                type="file"
                multiple
                accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                onChange={(e) => onFiles(e.target.files)}
                className="block w-full text-[13px] text-[#0A1F1C]/70 file:mr-3 file:rounded-lg file:border-0 file:bg-[#373461]/10 file:px-3 file:py-2 file:text-[12.5px] file:font-semibold file:text-[#373461]"
              />
              {files.length > 0 && (
                <ul className="mt-2 space-y-0.5 text-[12px] text-[#0A1F1C]/60">
                  {files.map((f) => (
                    <li key={f.name + f.size}>{f.name}</li>
                  ))}
                </ul>
              )}
            </Field>

            <div className="grid gap-4 border-t border-[#0A1F1C]/8 pt-5 sm:grid-cols-2">
              <Field label="Create a password" error={form.errors.password}>
                <input type="password" autoComplete="new-password" className={inputClass} value={form.data.password} onChange={(e) => form.setData('password', e.target.value)} required />
                <p className="mt-1 text-[11.5px] text-[#0A1F1C]/50">At least 12 characters, with upper and lower case letters, a number and a symbol.</p>
              </Field>
              <Field label="Confirm password">
                <input type="password" autoComplete="new-password" className={inputClass} value={form.data.password_confirmation} onChange={(e) => form.setData('password_confirmation', e.target.value)} required />
              </Field>
            </div>

            <button
              disabled={form.processing}
              className="w-full rounded-full bg-[#373461] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#2a2850] disabled:opacity-50 sm:w-auto"
            >
              {form.processing ? 'Submitting…' : 'Submit registration'}
            </button>
            <p className="text-[12px] text-[#0A1F1C]/50">
              Already registered?{' '}
              <Link href="/login" className="font-semibold text-[#373461] hover:underline">
                Sign in
              </Link>
            </p>
          </form>

          <aside className="h-fit rounded-2xl bg-white p-5 shadow-[0_4px_24px_rgba(107,114,128,0.22)]">
            <h2 className="font-serif text-base font-semibold text-[#0A1F1C]">How onboarding works</h2>
            <ol className="mt-4 space-y-4">
              {STEPS.map(([title, text], i) => (
                <li key={title} className="flex gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#373461] text-[11px] font-semibold text-white">
                    {i + 1}
                  </span>
                  <span>
                    <span className="block text-[13px] font-semibold text-[#0A1F1C]">{title}</span>
                    <span className="block text-[12px] text-[#0A1F1C]/55">{text}</span>
                  </span>
                </li>
              ))}
            </ol>
          </aside>
        </div>
      </main>

      <CTAFooter />
    </>
  );
}
