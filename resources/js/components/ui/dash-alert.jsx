import React, { useState, useEffect } from "react";

import {  
  AlertTriangle, 
  RefreshCw, 
} from "lucide-react";


export default function DashAlert() {

    const [refreshing, setRefreshing] = useState(false);
    const [lastUpdated, setLastUpdated] = useState("Just now");

    function handleRefresh() {
        setRefreshing(true);
        setTimeout(() => { setRefreshing(false); setLastUpdated("Just now"); }, 900);
    }


    return (
        <>
            <div className="space-y-5">
                {/* ── 1. ALERT BAR ── */}
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <div className="flex flex-1 items-start gap-3 rounded-2xl border border-[#B3401F]/20 bg-[#FBEEE9] px-4 py-3">
                    <AlertTriangle size={16} className="mt-0.5 shrink-0 text-[#B3401F]" />
                    <div className="flex-1 min-w-0">
                        <p className="text-[13px] font-semibold text-[#B3401F]">3 items require immediate attention</p>
                        <div className="mt-1 flex flex-wrap gap-3 text-[11px] text-[#B3401F]/70">
                        <span>• ENG-005 SLA breached (2d overdue)</span>
                        <span>• 7 documents awaiting verification</span>
                        <span>• Adaeze Okonkwo PAYE overdue (3d)</span>
                        </div>
                    </div>
                    <button className="shrink-0 rounded-lg border border-[#B3401F]/25 px-3 py-1.5 text-[11px] font-semibold text-[#B3401F] hover:bg-[#B3401F]/8 transition-colors whitespace-nowrap">
                        View all
                    </button>
                    </div>
                    <div className="flex items-center gap-2 self-start sm:self-auto">
                    <button onClick={handleRefresh}
                        className="flex items-center gap-1.5 rounded-xl border border-[#0A1F1C]/10 bg-white px-3.5 py-2.5 text-[12px] font-semibold text-[#0A1F1C]/60 shadow-sm hover:border-[#373461]/25 hover:text-[#373461] transition-colors">
                        <RefreshCw size={13} className={refreshing ? "animate-spin" : ""} />
                        Refresh
                    </button>
                    <span className="text-[11px] text-[#0A1F1C]/35 whitespace-nowrap">Updated {lastUpdated}</span>
                    </div>
                </div>
            </div>
        </>
    )
}