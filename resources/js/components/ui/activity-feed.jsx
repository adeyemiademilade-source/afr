import { Data } from "@/constants/mock-data";
import { Activity } from "lucide-react";



export default function ActivityFeed() {
    return (
        <>
            <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white shadow-sm">
                <div className="flex items-center justify-between border-b border-[#0A1F1C]/6 px-5 py-4">
                    <div>
                        <h3 className="font-semibold text-[#0A1F1C]">Activity Feed</h3>
                        <p className="text-[11px] text-[#0A1F1C]/40 mt-0.5">All advisor and system actions today</p>
                    </div>
                    <Activity size={15} className="text-[#0A1F1C]/30" />
                </div>
                <div className="px-5 py-2">
                    {Data.ACTIVITY.map((item, i) => (
                        <div key={i} className="flex gap-3 py-3 border-b border-[#0A1F1C]/5 last:border-0">
                            {/* Timeline dot */}
                            <div className="flex flex-col items-center">
                                <div className="h-5 w-5 rounded-full flex items-center justify-center shrink-0"
                                    style={{ background: item.color + "15" }}>
                                    <span className="h-1.5 w-1.5 rounded-full" style={{ background: item.color }} />
                                </div>
                                {i < Data.ACTIVITY.length - 1 && (
                                    <div className="mt-0.5 w-px flex-1 bg-[#0A1F1C]/6" style={{ minHeight: "1rem" }} />
                                )}
                            </div>
                            {/* Content */}
                            <div className="flex-1 min-w-0 pb-0.5">
                                <div className="flex items-start justify-between gap-2">
                                    <p className="text-[12px] leading-snug text-[#0A1F1C]">
                                        <span className="font-semibold">{item.actor}</span>
                                        {" "}<span className="text-[#0A1F1C]/50">{item.action}</span>
                                        {" "}<span className="font-medium" style={{ color: item.color }}>{item.target}</span>
                                    </p>
                                    <span className="shrink-0 text-[10px] text-[#0A1F1C]/30 whitespace-nowrap">{item.time}</span>
                                </div>
                                <p className="text-[11px] text-[#0A1F1C]/40 mt-0.5">{item.detail}</p>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </>
    );
}