import { useState } from "react";
import { Head, router } from "@inertiajs/react";
import { route } from "ziggy-js";

type JobAssignment = {
  id: number;
  status: "pending" | "in_progress" | "completed" | "on_hold";
  progress_notes: string | null;
  assignable_type: string;
  assignable: { id: number; [key: string]: unknown } | null;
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

      <div className="mb-4">
        <div className="text-[20px] font-semibold text-[#0A1F1C]">My Jobs</div>
        <div className="text-[13px] text-[#0A1F1C]/50">
          Work assigned to you. Update the status as you make progress.
        </div>
      </div>

      {jobs.length === 0 && (
        <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white px-4 py-8 text-center text-[13.5px] text-[#0A1F1C]/40">
          No jobs assigned yet.
        </div>
      )}

      <div className="space-y-3">
        {jobs.map((job) => (
          <div key={job.id} className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-[13px] font-medium uppercase tracking-wide text-[#0A1F1C]/40">
                  {moduleLabel(job.assignable_type)}
                </div>
                <div className="text-[14px] font-semibold text-[#0A1F1C]">
                  Job #{job.assignable?.id ?? job.id}
                </div>
              </div>
              <span className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${STATUS_COLOR[job.status]}`}>
                {STATUS_LABEL[job.status]}
              </span>
            </div>

            <textarea
              placeholder="Add a progress note (optional)"
              defaultValue={job.progress_notes ?? ""}
              onChange={(e) => setNotesDraft({ ...notesDraft, [job.id]: e.target.value })}
              className="mt-3 w-full rounded-lg border border-[#0A1F1C]/15 px-3 py-2 text-[13.5px]"
              rows={2}
            />

            <div className="mt-3 flex flex-wrap gap-2">
              {(Object.keys(STATUS_LABEL) as JobAssignment["status"][]).map((status) => (
                <button
                  key={status}
                  onClick={() => updateStatus(job, status)}
                  disabled={job.status === status}
                  className={`rounded-lg px-3 py-1.5 text-[12.5px] font-medium ${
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