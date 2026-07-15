import { Data } from "@/constants/mock-data";

function PipelineBar() {
  const total = Data.PIPELINE_STATUSES.reduce((a, s) => a + s.count, 0);
  return (
    <div>
      {/* Stacked bar */}
      <div className="flex h-3 overflow-hidden rounded-full mb-3">
        {Data.PIPELINE_STATUSES.map((s, i) => (
          <div key={s.status}
            className="h-full transition-all"
            style={{ width: `${(s.count / total) * 100}%`, background: s.color, opacity: 0.85 + i * 0.02 }}
            title={`${s.label}: ${s.count}`}
          />
        ))}
      </div>
      {/* Legend */}
      <div className="grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-3">
        {Data.PIPELINE_STATUSES.map(s => (
          <div key={s.status} className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[11px] text-[#0A1F1C]/60">
              <span className="h-2 w-2 rounded-full" style={{ background: s.color }} />
              {s.label}
            </span>
            <span className="text-[11px] font-bold text-[#0A1F1C]">{s.count}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function PipelineBreakdown() {
    return (
        <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between mb-4">
            <div>
              <h3 className="font-semibold text-[#0A1F1C]">Engagement Pipeline</h3>
              <p className="text-[11px] text-[#0A1F1C]/40 mt-0.5">Active engagements by stage</p>
            </div>
            <div className="text-right">
              <p className="font-serif text-lg font-bold text-[#0A1F1C]">
                {Data.PIPELINE_STATUSES.reduce((a, s) => a + s.count, 0)}
              </p>
              <p className="text-[10px] text-[#0A1F1C]/35">total active</p>
            </div>
          </div>
          <PipelineBar />
        </div>
    );
}