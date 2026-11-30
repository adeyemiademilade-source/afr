import { useEffect, useId, useMemo, useRef, useState } from 'react';

/**
 * A multi-select box: the selected items show as chips inside the box, and
 * clicking it opens a searchable list with a tick beside each chosen item.
 *
 * Used for "Area(s) of expertise" on the vendor forms, where the options are
 * the service types from the database. An option can be `locked` — shown as
 * selected but not removable (e.g. a category DASformation has already
 * approved for the vendor).
 *
 * Keyboard: Enter / Space / ↓ open the list; Esc closes it; Tab leaves.
 * Options are real buttons, so they are reachable with Tab and toggle with
 * Enter or Space.
 */
export type MultiSelectOption = {
  id: number;
  label: string;
  /** Selected and can't be removed by the person using the form. */
  locked?: boolean;
  /** Small text shown beside the label in the list (e.g. "Approved"). */
  note?: string;
};

export default function MultiSelect({
  options,
  value,
  onChange,
  placeholder = 'Select one or more…',
  searchPlaceholder = 'Search…',
  emptyText = 'Nothing matches your search.',
  invalid = false,
}: {
  options: MultiSelectOption[];
  value: number[];
  onChange: (ids: number[]) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  invalid?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listId = useId();

  const selected = useMemo(
    () => options.filter((o) => value.includes(o.id) || o.locked),
    [options, value],
  );
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options;
  }, [options, query]);

  // Close on a click outside the box.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  useEffect(() => {
    if (open) searchRef.current?.focus();
    else setQuery('');
  }, [open]);

  function toggle(option: MultiSelectOption) {
    if (option.locked) return;
    onChange(value.includes(option.id) ? value.filter((x) => x !== option.id) : [...value, option.id]);
  }

  return (
    <div
      ref={rootRef}
      className="relative"
      onKeyDown={(e) => {
        if (e.key === 'Escape') setOpen(false);
      }}
    >
      {/* The box */}
      <div
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-haspopup="listbox"
        tabIndex={0}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return;
          if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
            e.preventDefault();
            setOpen(true);
          }
        }}
        className={`flex min-h-[44px] w-full cursor-pointer flex-wrap items-center gap-1.5 rounded-lg border bg-white px-2.5 py-2 pr-9 text-sm focus:outline-none focus:ring-1 ${
          invalid
            ? 'border-[#B3401F] focus:border-[#B3401F] focus:ring-[#B3401F]/25'
            : 'border-[#0A1F1C]/15 focus:border-[#373461] focus:ring-[#373461]/20'
        } ${open ? 'border-[#373461] ring-1 ring-[#373461]/20' : ''}`}
      >
        {selected.length === 0 && <span className="px-0.5 text-[#0A1F1C]/40">{placeholder}</span>}
        {selected.map((o) => (
          <span
            key={o.id}
            className="inline-flex items-center gap-1 rounded-full bg-[#373461]/10 px-2.5 py-1 text-[12px] font-medium text-[#373461]"
          >
            {o.label}
            {o.locked ? (
              <span title="Approved — only DASformation can change this" aria-label="approved">
                ✓
              </span>
            ) : (
              <button
                type="button"
                aria-label={`Remove ${o.label}`}
                onClick={(e) => {
                  e.stopPropagation();
                  toggle(o);
                }}
                className="-mr-0.5 rounded-full px-1 leading-none text-[#373461]/70 hover:bg-[#373461]/15 hover:text-[#373461]"
              >
                ×
              </button>
            )}
          </span>
        ))}
        <span
          aria-hidden
          className={`pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-[#0A1F1C]/50 transition ${
            open ? 'rotate-180' : ''
          }`}
        >
          ▼
        </span>
      </div>

      {/* The list */}
      {open && (
        <div className="absolute left-0 right-0 z-30 mt-1 overflow-hidden rounded-lg border border-[#0A1F1C]/15 bg-white shadow-[0_8px_24px_rgba(10,31,28,0.14)]">
          {options.length > 6 && (
            <div className="border-b border-[#0A1F1C]/8 p-2">
              <input
                ref={searchRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                className="w-full rounded-md border border-[#0A1F1C]/12 px-2.5 py-1.5 text-[13px] focus:border-[#373461] focus:outline-none"
              />
            </div>
          )}
          <ul id={listId} role="listbox" aria-multiselectable="true" className="max-h-60 overflow-y-auto py-1">
            {visible.length === 0 && <li className="px-3 py-2 text-[12.5px] text-[#0A1F1C]/45">{emptyText}</li>}
            {visible.map((o) => {
              const on = value.includes(o.id) || !!o.locked;
              return (
                <li key={o.id} role="option" aria-selected={on}>
                  <button
                    type="button"
                    disabled={o.locked}
                    onClick={() => toggle(o)}
                    className={`flex w-full items-center gap-2.5 px-3 py-2 text-left text-[13px] ${
                      o.locked ? 'cursor-default text-[#0A1F1C]/55' : 'text-[#0A1F1C] hover:bg-[#373461]/6'
                    }`}
                  >
                    <span
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[10px] leading-none ${
                        on ? 'border-[#373461] bg-[#373461] text-white' : 'border-[#0A1F1C]/25 bg-white text-transparent'
                      }`}
                    >
                      ✓
                    </span>
                    <span className="flex-1">{o.label}</span>
                    {o.note && <span className="text-[11px] text-[#0A1F1C]/40">{o.note}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="flex items-center justify-between border-t border-[#0A1F1C]/8 px-3 py-1.5 text-[11.5px] text-[#0A1F1C]/50">
            <span>{selected.length} selected</span>
            <button type="button" onClick={() => setOpen(false)} className="font-semibold text-[#373461] hover:underline">
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
