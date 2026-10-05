import { useState } from "react";
import { Head, Link, router } from "@inertiajs/react";
import { route } from "ziggy-js";

type JobAssignment = {
  id: number;
  status: "pending" | "in_progress" | "completed" | "on_hold";
  progress_notes: string | null;
  assignable_type: string;
  assignable: {
    id: number;
    reference?: string;
    client?: { id: number; name: string } | null;
    service?: { id: number; name: string } | null;
    sla_status?: string;
    status?: string;
    details?: Record<string, unknown> | null;
  } | null;
  created_at: string;
};

const STATUS_LABEL: Record<JobAssignment["status"], string> = {
  pending: "Pending",
  in_progress: "In progress",
  completed: "Completed",
  on_hold: "On hold",
};

const STATUS_COLOR: Record<JobAssignment["status"], string> = {
  pending: "bg-[#0A1F1C]/8 text-[#0A1F1C]/60",
  in_progress: "bg-blue-500/10 text-blue-600",
  completed: "bg-[#373461]/10 text-[#373461]",
  on_hold: "bg-[#B3401F]/10 text-[#B3401F]",
};

function moduleLabel(assignableType: string): string {
  // assignable_type stores the full model class (e.g. App\Models\BrandingOrder)
  const short = assignableType.split("\\").pop() ?? assignableType;
  return short.replace(/([a-z])([A-Z])/g, "$1 $2");
}

export default function VendorJobs({ jobs = [] }: { jobs?: JobAssignment[] }) {
  const [notesDraft, setNotesDraft] = useState<Record<number, string>>({});

  function updateStatus(job: JobAssignment, status: JobAssignment["status"]) {
    router.patch(
      route("admin.vendor.jobs.update-progress", job.id),
      { status, progress_notes: notesDraft[job.id] ?? job.progress_notes ?? "" },
      { preserveScroll: true }
    );
  }

  return (
    <>
      <Head title="My Jobs" />

      <div className="mb-3 md:mb-4">
        <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">My Jobs</h1>
        <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
          Work assigned to you. Update the status as you make progress.
        </p>
      </div>

      {jobs.length === 0 && (
        <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white px-4 py-6 text-center text-[13px] text-[#0A1F1C]/40 md:py-8 md:text-[13.5px]">
          No jobs assigned yet.
        </div>
      )}

      <div className="space-y-2.5 md:space-y-3">
        {jobs.map((job) => (
          <div key={job.id} className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-3 md:p-4">
            <div className="flex items-start justify-between gap-2 md:gap-4">
              <div className="min-w-0">
                <div className="text-[11px] font-medium uppercase tracking-wide text-[#0A1F1C]/40 md:text-[13px]">
                  {moduleLabel(job.assignable_type)}
                </div>
                <div className="truncate text-[13.5px] font-semibold text-[#0A1F1C] md:text-[14px]">
                  {job.assignable?.reference ?? `Job #${job.assignable?.id ?? job.id}`}
                </div>
                <div className="text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[12.5px]">
                  {[job.assignable?.client?.name, job.assignable?.service?.name]
                    .filter(Boolean)
                    .join(" · ") || "—"}
                </div>
              </div>
              <span className={`shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[10.5px] font-medium md:px-2.5 md:py-1 md:text-[11px] ${STATUS_COLOR[job.status]}`}>
                {STATUS_LABEL[job.status]}
              </span>
            </div>

            <Link
              href={route("admin.vendor.jobs.show", job.id)}
              className="mt-2 inline-block text-[12px] font-semibold text-[#373461] hover:underline md:text-[12.5px]"
            >
              View details, upload files &amp; submit a quote →
            </Link>

            <textarea
              placeholder="Add a progress note (optional)"
              defaultValue={job.progress_notes ?? ""}
              onChange={(e) => setNotesDraft({ ...notesDraft, [job.id]: e.target.value })}
              className="mt-3 w-full rounded-lg border border-[#0A1F1C]/15 px-2.5 py-1.5 text-[12.5px] md:px-3 md:py-2 md:text-[13.5px]"
              rows={2}
            />

            <div className="mt-3 grid grid-cols-2 gap-1.5 sm:flex sm:flex-wrap sm:gap-2">
              {(Object.keys(STATUS_LABEL) as JobAssignment["status"][]).map((status) => (
                <button
                  key={status}
                  onClick={() => updateStatus(job, status)}
                  disabled={job.status === status}
                  className={`rounded-lg px-2 py-1.5 text-[12px] font-medium sm:px-3 sm:text-[12.5px] ${
                    job.status === status
                      ? "cursor-default bg-[#0A1F1C]/5 text-[#0A1F1C]/30"
                      : "bg-[#0A1F1C]/[0.04] text-[#0A1F1C]/70 hover:bg-[#0A1F1C]/8"
                  }`}
                >
                  Mark {STATUS_LABEL[status]}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

VendorJobs.layout = {
  breadcrumbs: [
    { title: "My jobs", href: "/admin/my-jobs" },
  ],
};
