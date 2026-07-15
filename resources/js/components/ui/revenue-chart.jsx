import { TrendingUp } from "lucide-react";
//import { RevenueSpark } from "@/components/ui/revenue-spark";
import { Data } from "@/constants/mock-data";

function RevenueSpark() {
  const W = 320, H = 80, PAD = 12;
  const vals = Data.REVENUE_DATA.map(d => d.value);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const scaleY = v => H - PAD - ((v - min) / (max - min)) * (H - PAD * 2);
  const scaleX = i => PAD + (i / (vals.length - 1)) * (W - PAD * 2);

  const pts = vals.map((v, i) => `${scaleX(i)},${scaleY(v)}`).join(" ");
  const areaPath = `M${scaleX(0)},${scaleY(vals[0])} ${vals.map((v, i) => `L${scaleX(i)},${scaleY(v)}`).join(" ")} L${scaleX(vals.length - 1)},${H} L${scaleX(0)},${H} Z`;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ height: 80 }}>
      <defs>
        <linearGradient id="spark-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={Data.C.green} stopOpacity="0.2" />
          <stop offset="100%" stopColor={Data.C.green} stopOpacity="0.01" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill="url(#spark-grad)" />
      <polyline points={pts} fill="none" stroke={Data.C.green} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      {vals.map((v, i) => (
        <circle key={i} cx={scaleX(i)} cy={scaleY(v)} r={i === vals.length - 1 ? 4 : 2.5}
          fill={i === vals.length - 1 ? Data.C.green : "white"}
          stroke={Data.C.green} strokeWidth={i === vals.length - 1 ? 2 : 1.5} />
      ))}
    </svg>
  );
}

export default function RevenueChart() {
    return (
        <>
            <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-5 shadow-sm">
                <div className="flex items-start justify-between mb-4">
                    <div>
                        <h3 className="font-semibold text-[#0A1F1C]">Revenue Trend</h3>
                        <p className="text-[11px] text-[#0A1F1C]/40 mt-0.5">Monthly (₦ thousands) · Jan–Jun 2025</p>
                    </div>
                    <div className="text-right">
                        <p className="font-serif text-lg font-bold text-[#0B6E4F]">₦2.4M</p>
                        <p className="text-[10px] text-[#0B6E4F]/70 flex items-center gap-0.5 justify-end">
                        <TrendingUp size={10} /> +26% MoM
                    </p>
                    </div>
                </div>
                <RevenueSpark />
                <div className="mt-3 flex items-center justify-between text-[11px] text-[#0A1F1C]/35">
                    {Data.REVENUE_DATA.map(d => <span key={d.month}>{d.month}</span>)}
                </div>
            </div>
        </>
    );
}