import { Head, Link, useForm } from "@inertiajs/react";
import { ArrowLeft, Loader2, Send } from "lucide-react";
import { route } from "ziggy-js";

import { AttachmentPicker, attachmentError } from "@/components/ticket-thread";

interface Props {
  departments: { id: number; name: string }[];
  priorities: Record<string, string>;
  preselected: number | null;
}

const FIELD =
  "w-full rounded-xl border border-[#0A1F1C]/12 bg-white px-3 py-2 text-[13.5px] text-[#0A1F1C] focus:border-[#373461] focus:outline-none focus:ring-1 focus:ring-[#373461]/20";

export default function Create({ departments, priorities, preselected }: Props) {
  const form = useForm<{ department_id: string; subject: string; priority: string; body: string; attachments: File[] }>({
    department_id: preselected ? String(preselected) : "",
    subject: "",
    priority: "normal",
    body: "",
    attachments: [],
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    form.post(route("portal.support.store"), { forceFormData: true });
  };

  return (
    <>
      <Head title="New ticket" />

      <Link href={route("portal.support.index")} className="mb-3 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#373461] hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        All tickets
      </Link>

      <div className="mb-4">
        <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">New ticket</h1>
        <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
          Tell us what's going on. It goes straight to the department you choose, and we'll email you a copy.
        </p>
      </div>

      <form onSubmit={submit} className="max-w-2xl space-y-4 rounded-2xl border border-[#0A1F1C]/8 bg-white p-4 md:p-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label htmlFor="department_id" className="mb-1 block text-[12.5px] font-semibold text-[#0A1F1C]">
              Department
            </label>
            <select
              id="department_id"
              value={form.data.department_id}
              onChange={(e) => form.setData("department_id", e.target.value)}
              className={FIELD}
              required
            >
              <option value="">Select a department…</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
            {form.errors.department_id && <p className="mt-1 text-[12px] text-[#B3401F]">{form.errors.department_id}</p>}
          </div>

          <div>
            <label htmlFor="priority" className="mb-1 block text-[12.5px] font-semibold text-[#0A1F1C]">
              Priority
            </label>
            <select id="priority" value={form.data.priority} onChange={(e) => form.setData("priority", e.target.value)} className={FIELD}>
              {Object.entries(priorities).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            {form.errors.priority && <p className="mt-1 text-[12px] text-[#B3401F]">{form.errors.priority}</p>}
          </div>
        </div>

        <div>
          <label htmlFor="subject" className="mb-1 block text-[12.5px] font-semibold text-[#0A1F1C]">
            Subject
          </label>
          <input
            id="subject"
            value={form.data.subject}
            onChange={(e) => form.setData("subject", e.target.value)}
            maxLength={160}
            placeholder="A short summary of the problem"
            className={FIELD}
            required
          />
          {form.errors.subject && <p className="mt-1 text-[12px] text-[#B3401F]">{form.errors.subject}</p>}
        </div>

        <div>
          <label htmlFor="body" className="mb-1 block text-[12.5px] font-semibold text-[#0A1F1C]">
            Your report
          </label>
          <textarea
            id="body"
            value={form.data.body}
            onChange={(e) => form.setData("body", e.target.value)}
            rows={8}
            maxLength={5000}
            placeholder="Describe what happened, and include any order or invoice reference."
            className={`${FIELD} resize-y`}
            required
          />
          {form.errors.body && <p className="mt-1 text-[12px] text-[#B3401F]">{form.errors.body}</p>}
        </div>

        <AttachmentPicker
          files={form.data.attachments}
          onChange={(files) => form.setData("attachments", files)}
          error={attachmentError(form.errors as Record<string, string>)}
        />

        <div className="flex items-center justify-end gap-3">
          <Link href={route("portal.support.index")} className="text-[13px] font-semibold text-[#0A1F1C]/55 hover:underline">
            Cancel
          </Link>
          <button
            type="submit"
            disabled={form.processing}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#373461] px-4 py-2 text-[13.5px] font-semibold text-white disabled:opacity-60"
          >
            {form.processing ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Send className="h-4 w-4" aria-hidden="true" />}
            Send ticket
          </button>
        </div>
      </form>
    </>
  );
}

Create.layout = {
  breadcrumbs: [
    { title: "Support tickets", href: "/portal/support" },
    { title: "New ticket", href: "/portal/support/create" },
  ],
};
