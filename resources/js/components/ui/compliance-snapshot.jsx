import { Data } from "@/constants/mock-data";
import { motion } from "motion/react";
import { Calendar, Send } from "lucide-react";



export default function ComplianceSnapshot() {
    return (
        <>
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                className="rounded-2xl border border-[#0A1F1C]/8 bg-white shadow-sm"
            >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#0A1F1C]/6 px-5 py-4">
                    <div>
                        <h3 className="font-semibold text-[#0A1F1C]">Compliance Snapshot</h3>
                        <p className="text-[11px] text-[#0A1F1C]/40 mt-0.5">Upcoming & overdue obligations</p>
                    </div>
                    <button className="text-[12px] font-semibold text-[#373461] hover:underline">View calendar →</button>
                </div>

                {/* Summary pills */}
                <div className="flex flex-wrap gap-3 px-5 py-4 border-b border-[#0A1F1C]/5">
                    {Data.SUMMARY_PILLS.map(({ label, count, color, bg }) => (
                        <div key={label} className="flex-1 min-w-[86px] rounded-xl p-2.5 text-center" style={{ background: bg }}>
                            <p className="font-serif text-xl font-bold" style={{ color }}>{count}</p>
                            <p className="text-[10px] font-semibold" style={{ color }}>{label}</p>
                        </div>
                    ))}
                </div>

                {/* Obligation rows */}
                <div className="divide-y divide-[#0A1F1C]/5">
                    {Data.COMPLIANCE_SNAPSHOT.map((obl, i) => {
                        const isOverdue = obl.daysLeft < 0;
                        const isDueSoon = obl.daysLeft >= 0 && obl.daysLeft <= 14;
                        const urgencyColor = isOverdue ? Data.C.red : isDueSoon ? Data.C.amber : Data.C.green;
                        return (
                            <div key={i} className="flex items-center gap-3 px-5 py-3.5 hover:bg-[#F7F9F8] transition-colors cursor-pointer">
                                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
                                    style={{ background: urgencyColor + "12" }}>
                                    <Calendar size={14} style={{ color: urgencyColor }} />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <p className="text-[12px] font-semibold text-[#0A1F1C] truncate">{obl.client}</p>
                                    <p className="text-[10px] text-[#0A1F1C]/45 truncate">{obl.type}</p>
                                </div>
                                <div className="text-right shrink-0">
                                    <p className="text-[11px] font-bold whitespace-nowrap" style={{ color: urgencyColor }}>
                                        {isOverdue ? `${Math.abs(obl.daysLeft)}d overdue` : `${obl.daysLeft}d left`}
                                    </p>
                                    <p className="text-[10px] text-[#0A1F1C]/35 whitespace-nowrap">Due {obl.due}</p>
                                </div>
                                <div className="hidden shrink-0 gap-1.5 sm:flex">
                                    <button className="rounded-lg border border-[#0A1F1C]/10 px-2 py-1 text-[10px] font-semibold text-[#0A1F1C]/55 hover:border-[#373461]/25 hover:text-[#373461] transition-colors whitespace-nowrap">
                                        <Send size={9} className="inline mr-0.5" /> Remind
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
                <div className="border-t border-[#0A1F1C]/6 px-5 py-3">
                    <button className="text-[11px] font-semibold text-[#373461] hover:underline">
                        View all {Data.COMPLIANCE_SNAPSHOT.length + 2} obligations →
                    </button>
                </div>
            </motion.div>
        </>
    );
}