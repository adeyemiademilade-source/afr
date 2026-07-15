import { Data } from "@/constants/mock-data";
import { AlertCircle } from "lucide-react";


export default function AdvisoryWorkload() {
    return (
        <>
            <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white shadow-sm">
                <div className="flex items-center justify-between border-b border-[#0A1F1C]/6 px-5 py-4">
                    <div>
                        <h3 className="font-semibold text-[#0A1F1C]">Advisor Workload</h3>
                        <p className="text-[11px] text-[#0A1F1C]/40 mt-0.5">Active cases vs capacity</p>
                    </div>
                    <button className="text-[12px] font-semibold text-[#0B6E4F] hover:underline">Manage advisors →</button>
                </div>
                <div className="divide-y divide-[#0A1F1C]/5">
                {Data.ADVISORS.map(adv => {
                    const pct = Math.round((adv.cases / adv.max) * 100);
                    const barColor = pct >= 90 ? Data.C.red : pct >= 70 ? Data.C.amber : Data.C.green;
                    const isNearFull = pct >= 90;
                    return (
                    <div key={adv.name} className="flex items-center gap-4 px-5 py-3.5 hover:bg-[#F7F9F8] transition-colors">
                        {/* Avatar */}
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-bold text-[11px] text-[#0B6E4F]"
                            style={{ background: Data.C.green + "12" }}>
                            {adv.initials}
                        </div>
                        {/* Name + dept */}
                        <div className="w-40 shrink-0 hidden sm:block">
                            <p className="text-[13px] font-semibold text-[#0A1F1C]">{adv.name}</p>
                            <p className="text-[10px] text-[#0A1F1C]/40">{adv.dept} · {adv.location}</p>
                        </div>
                        {/* Bar */}
                        <div className="flex-1">
                            <div className="flex items-center justify-between mb-1">
                                <span className="text-[11px] font-semibold text-[#0A1F1C]">{adv.cases} cases</span>
                                <span className="text-[10px] text-[#0A1F1C]/35">of {adv.max} max</span>
                            </div>
                        <div className="h-2 w-full rounded-full bg-[#0A1F1C]/6">
                            <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: barColor }} />
                        </div>
                        </div>
                        {/* Pct */}
                        <div className="w-12 text-right shrink-0">
                            <span className="text-[12px] font-bold" style={{ color: barColor }}>{pct}%</span>
                        </div>
                        {/* Alert if near full */}
                        {isNearFull && (
                            <AlertCircle size={14} className="shrink-0" style={{ color: Data.C.red }} title="At capacity" />
                        )}
                    </div>
                    );
                })}
                </div>
            </div>
        </>
    );
}