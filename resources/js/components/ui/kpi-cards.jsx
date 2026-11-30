import React, { useState, useEffect } from "react";
import { Data } from "../../constants/mock-data";
import { TrendingDown, TrendingUp } from "lucide-react";

export default function KPICards() {

    return (
        <>
            {/* ── 2. KPI CARDS ── */}
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
                {Data.KPI_CARDS.map((card) => {
                const Icon = card.icon;
                const up = card.trend > 0;
                const neutral = card.trend === 0;
                return (
                    <div key={card.label} className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-4 shadow-sm hover:shadow-md transition-shadow">
                        <div className="flex items-start justify-between mb-3">
                            <span className="flex h-9 w-9 items-center justify-center rounded-xl"
                            style={{ background: card.color + "12" }}>
                            <Icon size={17} style={{ color: card.color }} />
                            </span>
                            {!neutral && (
                            <span className={`flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${up ? "bg-[#E8F5F0] text-[#373461]" : "bg-[#FBEEE9] text-[#B3401F]"}`}>
                                {up ? <TrendingUp size={9} /> : <TrendingDown size={9} />}
                                <span>{Math.abs(card.trend)}%</span>
                            </span>
                            )}
                        </div>
                        <p className="font-serif text-[22px] font-bold text-[#0A1F1C] leading-none">{card.value}</p>
                        <p className="mt-1 text-[12px] font-semibold text-[#0A1F1C]">{card.label}</p>
                        <p className="mt-0.5 text-[10px] text-[#0A1F1C]/35">{card.sub}</p>
                    </div>
                );
                })}
            </div>
        </>
    );

}