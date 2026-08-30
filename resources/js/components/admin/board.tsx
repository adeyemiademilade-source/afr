import { useState } from "react";
import { router } from "@inertiajs/react";
import { route } from "ziggy-js";

const COLUMNS = [
  { key: "draft",                label: "Draft",                tone: "gray"  },
  { key: "pending_payment",      label: "Pending Payment",       tone: "gray"  },
  { key: "payment_received",     label: "Payment Received",      tone: "blue"  },
  { key: "documents_requested",  label: "Documents Requested",   tone: "gold"  },
  { key: "documents_received",   label: "Documents Received",    tone: "gold"  },
  { key: "cac_submitted",        label: "CAC Submitted",         tone: "blue"  },
  { key: "cac_processing",       label: "CAC Processing",        tone: "blue"  },
  { key: "cac_approved",         label: "CAC Approved",          tone: "green" },
  { key: "cac_rejected",         label: "CAC Rejected",          tone: "red"   },
  { key: "completed",            label: "Completed",             tone: "green" },
  { key: "cancelled",            label: "Cancelled",             tone: "red"   },
];

const TONE_COLOR = { gray: "rgba(10,31,28,0.5)", blue: "#1D4ED8", gold: "#8A6D1D", green: "#373461", red: "#B3401F" };
const SLA_STYLE = {
  breached:  { bg: "#FBEEE9", color: "#B3401F" },
  at_risk:   { bg: "#FBF3E1", color: "#8A6D1D" },
  on_track:  { bg: "#EAE9F4", color: "#373461" },
};

export default function Board({ engagements }) {
  const [dragId, setDragId] = useState(null);
  const [overColumn, setOverColumn] = useState(null);

  function handleDrop(status) {
    if (dragId == null) return;

    const engagement = engagements.find((e) => e.id === dragId);
    if (engagement && engagement.status !== status) {
      router.patch(
        route("admin.engagements.update", dragId),
        { status },
        { preserveScroll: true, preserveState: true }
      );
    }

    setDragId(null);
    setOverColumn(null);
  }

  return (
    <div className="flex gap-4 overflow-x-auto pb-4">
      {COLUMNS.map((col) => {
        const items = engagements.filter((e) => e.status === col.key);
        const isOver = overColumn === col.key;

        return (
          <div
            key={col.key}
            onDragOver={(e) => { e.preventDefault(); setOverColumn(col.key); }}
            onDragLeave={() => setOverColumn((c) => (c === col.key ? null : c))}
            onDrop={(e) => { e.preventDefault(); handleDrop(col.key); }}
            className={`flex w-72 shrink-0 flex-col rounded-2xl border transition ${
              isOver ? "border-[#373461]/40 bg-[#373461]/[0.04]" : "border-[#0A1F1C]/8 bg-[#0A1F1C]/[0.015]"
            }`}
          >
            <div className="flex items-center justify-between border-b border-[#0A1F1C]/8 px-3.5 py-3">
              <span className="text-[12.5px] font-semibold" style={{ color: TONE_COLOR[col.tone] }}>
                {col.label}
              </span>
              <span className="rounded-full bg-[#0A1F1C]/8 px-2 py-0.5 text-[11px] font-semibold text-[#0A1F1C]/50">
                {items.length}
              </span>
            </div>

            <div className="min-h-[80px] flex-1 space-y-2 p-2.5">
              {items.map((e) => {
                const sla = SLA_STYLE[e.sla_status];

                return (
                  <div
                    key={e.id}
                    draggable
                    onDragStart={() => setDragId(e.id)}
                    onDragEnd={() => { setDragId(null); setOverColumn(null); }}
                    className="cursor-grab rounded-xl border border-[#0A1F1C]/8 bg-white p-3 shadow-sm active:cursor-grabbing"
                  >
                    <p className="text-[12.5px] font-semibold">{e.reference}</p>
                    <p className="mt-0.5 truncate text-[12px] text-[#0A1F1C]/50">{e.client?.name}</p>
                    <p className="mt-0.5 truncate text-[11.5px] text-[#0A1F1C]/40">{e.package?.name}</p>

                    <div className="mt-2 flex items-center justify-between">
                      <span className="text-[11.5px] font-semibold text-[#0A1F1C]/70">
                        ₦{Number(e.amount).toLocaleString()}
                      </span>
                      {sla && (
                        <span
                          className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                          style={{ background: sla.bg, color: sla.color }}
                        >
                          {e.sla_status.replace("_", " ")}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}

              {items.length === 0 && (
                <p className="px-1 py-3 text-center text-[11.5px] text-[#0A1F1C]/25">No engagements</p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
