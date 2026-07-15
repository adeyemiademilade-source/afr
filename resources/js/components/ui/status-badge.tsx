const PALETTE = {
  green:  { bg: "#EAF4EF", color: "#0B6E4F" },
  gold:   { bg: "#FBF3E1", color: "#8A6D1D" },
  red:    { bg: "#FBEEE9", color: "#B3401F" },
  gray:   { bg: "#F1F1EF", color: "rgba(10,31,28,0.55)" },
  blue:   { bg: "#EAF1FB", color: "#1D4ED8" },
};

export default function StatusBadge({ label, tone = "gray" }) {
  const { bg, color } = PALETTE[tone] || PALETTE.gray;

  return (
    <span
      className="inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold"
      style={{ background: bg, color }}
    >
      {label}
    </span>
  );
}
