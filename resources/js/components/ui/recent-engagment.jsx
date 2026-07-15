import { Data} from "@/constants/mock-data";
import { AlertTriangle, FolderOpen, Plus } from "lucide-react";

function StatusBadge({ status }) {
  const m = Data.STATUS_META[status] ?? { label: status, bg: "#F0F2F1", color: Data.C.muted };
  return (
    <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap"
      style={{ background: m.bg, color: m.color }}>{m.label}</span>
  );
}

function SLADot({ sla }) {
  const m = Data.SLA_META[sla] ?? Data.SLA_META.on_track;
  return (
    <span className="flex items-center gap-1 text-[11px] font-semibold whitespace-nowrap" style={{ color: m.color }}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: m.color }} />
      {m.label}
    </span>
  );
}

export default function RecentEngagement() {
    return (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        {/* Recent engagements table */}
        <div className="xl:col-span-2 rounded-2xl border border-[#0A1F1C]/8 bg-white shadow-sm overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#0A1F1C]/6 px-5 py-4">
            <div>
              <h3 className="font-semibold text-[#0A1F1C]">Recent Engagements</h3>
              <p className="text-[11px] text-[#0A1F1C]/40 mt-0.5">Last 7 days · sorted by updated</p>
            </div>
            <div className="flex items-center gap-2">
              <button className="flex items-center gap-1.5 rounded-xl border border-[#0A1F1C]/10 px-3 py-1.5 text-[11px] font-semibold text-[#0A1F1C]/55 hover:border-[#0B6E4F]/25 hover:text-[#0B6E4F] transition-colors">
                <Plus size={11} /> New
              </button>
              <button className="text-[12px] font-semibold text-[#0B6E4F] hover:underline transition-colors whitespace-nowrap">
                View all →
              </button>
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-[12px]">
              <thead>
                <tr className="border-b border-[#0A1F1C]/6 bg-[#F7F9F8]">
                  {["Client","Type","Status","SLA","Advisor","Amount","Docs"].map(h => (
                    <th key={h} className="px-4 py-2.5 text-left text-[10px] font-bold uppercase tracking-wider text-[#0A1F1C]/35">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#0A1F1C]/4">
                {Data.RECENT_ENGAGEMENTS.map(eng => (
                  <tr key={eng.id} className="group hover:bg-[#F7F9F8] transition-colors cursor-pointer">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="h-7 w-7 shrink-0 rounded-full flex items-center justify-center text-[10px] font-bold text-[#0B6E4F]"
                          style={{ background: Data.C.green + "15" }}>
                          {eng.initials}
                        </div>
                        <div>
                          <p className="font-semibold text-[#0A1F1C] whitespace-nowrap">{eng.client}</p>
                          <p className="text-[10px] text-[#0A1F1C]/35">{eng.id} · {eng.date}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[#0A1F1C]/60 whitespace-nowrap">{eng.type}</td>
                    <td className="px-4 py-3"><StatusBadge status={eng.status} /></td>
                    <td className="px-4 py-3"><SLADot sla={eng.sla} /></td>
                    <td className="px-4 py-3 text-[#0A1F1C]/55 whitespace-nowrap">{eng.advisor}</td>
                    <td className="px-4 py-3 font-semibold text-[#0A1F1C] whitespace-nowrap">{eng.amount}</td>
                    <td className="px-4 py-3">
                      <span className={`font-semibold text-[11px] ${eng.docs.split("/")[0] === eng.docs.split("/")[1] ? "text-[#0B6E4F]" : "text-[#C07A16]"}`}>
                        {eng.docs}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right sidebar: Alerts + Quick Actions */}
        <div className="space-y-4">
          {/* SLA Alerts */}
          <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white shadow-sm">
            <div className="flex items-center gap-2 border-b border-[#0A1F1C]/6 px-4 py-3.5">
              <AlertTriangle size={14} className="text-[#B3401F]" />
              <h3 className="font-semibold text-[#0A1F1C] text-[13px]">SLA Alerts</h3>
              <span className="ml-auto rounded-full bg-[#FBEEE9] px-2 py-0.5 text-[10px] font-bold text-[#B3401F]">
                {Data.SLA_ALERTS.length}
              </span>
            </div>
            <div className="divide-y divide-[#0A1F1C]/5">
              {Data.SLA_ALERTS.map(alert => (
                <div key={alert.id} className="px-4 py-3 hover:bg-[#F7F9F8] cursor-pointer transition-colors">
                  <div className="flex items-center justify-between mb-0.5">
                    <p className="text-[12px] font-semibold text-[#0A1F1C]">{alert.client}</p>
                    <SLADot sla={alert.sla} />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[#0A1F1C]/40">
                    <span>{alert.type} · {alert.id}</span>
                    <span style={{ color: alert.sla === "breached" ? Data.C.red : Data.C.amber }}>{alert.hours}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Document queue */}
          <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white shadow-sm">
            <div className="flex items-center gap-2 border-b border-[#0A1F1C]/6 px-4 py-3.5">
              <FolderOpen size={14} className="text-[#C07A16]" />
              <h3 className="font-semibold text-[#0A1F1C] text-[13px]">Doc Verification Queue</h3>
              <span className="ml-auto rounded-full bg-[#FFF4E0] px-2 py-0.5 text-[10px] font-bold text-[#C07A16]">
                {Data.DOC_QUEUE.length}
              </span>
            </div>
            <div className="divide-y divide-[#0A1F1C]/5">
              {Data.DOC_QUEUE.map((doc, i) => (
                <div key={i} className="flex items-center justify-between px-4 py-3 hover:bg-[#F7F9F8] cursor-pointer transition-colors">
                  <div>
                    <p className="text-[12px] font-semibold text-[#0A1F1C]">{doc.client}</p>
                    <p className="text-[10px] text-[#0A1F1C]/40">{doc.docType} · {doc.engagement}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-[#0A1F1C]/35">Wait: {doc.wait}</span>
                    <button className="rounded-lg bg-[#0B6E4F] px-2 py-1 text-[10px] font-semibold text-white hover:bg-[#09573F] transition-colors">
                      Review
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <div className="border-t border-[#0A1F1C]/6 px-4 py-3">
              <button className="text-[11px] font-semibold text-[#0B6E4F] hover:underline">View all 7 pending →</button>
            </div>
          </div>

          {/* Quick actions */}
          <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-4 shadow-sm">
            <h3 className="font-semibold text-[#0A1F1C] text-[13px] mb-3">Quick Actions</h3>
            <div className="grid grid-cols-2 gap-2">
              {Data.QUICK_ACTIONS.map(({ icon: Icon, label, color }) => (
                <button key={label}
                  className="flex flex-col items-center gap-1.5 rounded-xl border border-[#0A1F1C]/8 px-2 py-3 text-center text-[10px] font-semibold text-[#0A1F1C]/60 hover:border-[#0A1F1C]/20 hover:bg-[#F7F9F8] transition-all">
                  <Icon size={15} style={{ color }} />
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
}