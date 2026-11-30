/**
 * Progress header for step-by-step intake forms: a filled bar, "Step x of n"
 * and what the current step is. Purely presentational.
 */
export function IntakeProgress({
    current,
    total,
    group,
    title,
    groups,
}: {
    /** 0-based index of the current step */
    current: number;
    total: number;
    /** What this step belongs to — the service or package name */
    group?: string | null;
    /** The step's own heading (section name, "Documents", ...) */
    title?: string | null;
    /** Optional ordered list of every form in the flow, to show where the client is among them */
    groups?: { name: string; done: boolean; active: boolean }[];
}) {
    const percent = total <= 1 ? 100 : Math.round(((current + 1) / total) * 100);

    return (
        <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3 text-[12.5px]">
                <p className="font-semibold uppercase tracking-wide text-[#373461]">
                    Step {Math.min(current + 1, total)} of {total}
                </p>
                <p className="font-medium text-[#0A1F1C]/50">{percent}% complete</p>
            </div>

            <div
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={total}
                aria-valuenow={Math.min(current + 1, total)}
                aria-label="Intake progress"
                className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#0A1F1C]/8"
            >
                <div className="h-full rounded-full bg-[#373461] transition-all duration-300" style={{ width: `${percent}%` }} />
            </div>

            {groups && groups.length > 1 && (
                <ol className="mt-3 flex flex-wrap gap-1.5">
                    {groups.map((g, i) => (
                        <li
                            key={`${g.name}-${i}`}
                            className={`rounded-full px-2.5 py-1 text-[11.5px] font-medium ${
                                g.active
                                    ? "bg-[#373461] text-white"
                                    : g.done
                                      ? "bg-[#2F7A4D]/10 text-[#2F7A4D]"
                                      : "bg-[#0A1F1C]/5 text-[#0A1F1C]/50"
                            }`}
                        >
                            {g.done ? "✓ " : ""}
                            {g.name}
                        </li>
                    ))}
                </ol>
            )}

            {(group || title) && (
                <p className="mt-3 text-[13px] text-[#0A1F1C]/60">
                    <span>{group}
                    {group && title ? " · " : ""}</span>
                    {title && <span className="font-semibold text-[#0A1F1C]">{title}</span>}
                </p>
            )}
        </div>
    );
}
