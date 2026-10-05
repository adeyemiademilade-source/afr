import { useState } from "react";
import { ChevronUp, ChevronDown, Trash2, Plus } from "lucide-react";
import axios from "axios";
import { route } from "ziggy-js";

type JSONValue = string | number | boolean | null | JSONValue[] | { [key: string]: JSONValue };

const ACRONYMS = ["cta", "url", "id", "faq", "seo", "cac", "ngn", "usd", "api", "cta_href", "cta_text"];

function humanize(key: string): string {
  return key
    .replace(/_/g, " ")
    .split(" ")
    .map((word) => (ACRONYMS.includes(word.toLowerCase()) ? word.toUpperCase() : word.charAt(0).toUpperCase() + word.slice(1)))
    .join(" ");
}

function isLongTextKey(key: string | undefined, value: string): boolean {
  if (value.length > 80) return true;
  return !!key && /description|text|body|intro|paragraph|excerpt|subtitle|answer|bio|content|summary|statement|note/i.test(key);
}

function isColorKey(key: string | undefined): boolean {
  return !!key && /color$/i.test(key);
}

function isImageKey(key: string | undefined): boolean {
  return !!key && /photo|image|cover|avatar|logo/i.test(key);
}

// Blanks out a value while keeping its shape — used when adding a new
// item to an array of objects, so the new item already has every field
// the existing ones do, just empty, instead of the admin having to
// guess what fields belong there.
function blankClone(sample: JSONValue): JSONValue {
  if (Array.isArray(sample)) return [];
  if (sample !== null && typeof sample === "object") {
    return Object.fromEntries(Object.entries(sample).map(([k, v]) => [k, blankClone(v)]));
  }
  if (typeof sample === "number") return 0;
  if (typeof sample === "boolean") return false;
  return "";
}

function ColorField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const hex = /^#[0-9a-fA-F]{6}$/.test(value) ? value : "#373461";
  return (
    <div className="flex items-center gap-2">
      <input
        type="color"
        value={hex}
        onChange={(e) => onChange(e.target.value)}
        className="h-9 w-11 shrink-0 cursor-pointer rounded-md border border-[#0A1F1C]/12 bg-white p-0.5"
      />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="#373461"
        className="w-full rounded-md border border-[#0A1F1C]/12 px-2.5 py-2 text-[13px] text-[#0A1F1C] focus:border-[#373461] focus:outline-none"
      />
    </div>
  );
}

// Every image-like field (photo/image/cover/avatar/logo) across every
// page's sections — team member photos, leadership headshots, brand
// logos, etc. — goes through this one component, so upgrading it here
// covers career and every other page's picture inputs in one place.
// Uploading a file stores it server-side (see
// PageSectionController::uploadImage) and swaps the returned public URL
// straight into the same string field a pasted URL would occupy — the
// underlying content shape doesn't change either way.
function ImageUrlField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(file: File | null) {
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append("image", file);
      const { data } = await axios.post<{ url: string }>(route("admin.pages.images.upload"), formData);
      onChange(data.url);
    } catch {
      setError("Upload failed — try again or paste a URL instead.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="flex items-start gap-2">
      {value && <img src={value} alt="" className="h-9 w-9 shrink-0 rounded-md border border-[#0A1F1C]/10 object-cover" />}
      <div className="flex-1 space-y-1.5">
        <div className="flex items-center gap-2">
          <input
            type="file"
            accept="image/*"
            disabled={uploading}
            onChange={(e) => handleFile(e.target.files?.[0] ?? null)}
            className="block flex-1 text-[12px] text-[#0A1F1C]/70 file:mr-2 file:rounded-md file:border-0 file:bg-[#373461] file:px-2.5 file:py-1.5 file:text-[11.5px] file:font-semibold file:text-white disabled:opacity-50"
          />
          {uploading && <span className="text-[11px] text-[#0A1F1C]/40">Uploading…</span>}
        </div>
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="…or paste an image URL"
          className="w-full rounded-md border border-[#0A1F1C]/12 px-2.5 py-2 text-[13px] text-[#0A1F1C] focus:border-[#373461] focus:outline-none"
        />
        {error && <p className="text-[11px] text-[#B3401F]">{error}</p>}
      </div>
    </div>
  );
}

function ObjectField({ obj, onChange, depth }: { obj: Record<string, JSONValue>; onChange: (v: Record<string, JSONValue>) => void; depth: number }) {
  const entries = Object.entries(obj);

  function setKey(k: string, v: JSONValue) {
    onChange({ ...obj, [k]: v });
  }

  const inner =
    entries.length === 0 ? (
      <p className="text-[12px] text-[#0A1F1C]/40">No fields — use "Edit as JSON" above to add some.</p>
    ) : (
      <div className="space-y-2.5">
        {entries.map(([k, v]) =>
          typeof v === "boolean" ? (
            <label key={k} className="flex items-center gap-2 text-[13px] text-[#0A1F1C]/70">
              <input type="checkbox" checked={v} onChange={(e) => setKey(k, e.target.checked)} />
              {humanize(k)}
            </label>
          ) : (
            <div key={k}>
              <label className="mb-1 block text-[11px] text-[#0A1F1C]/50">{humanize(k)}</label>
              <ContentField value={v} onChange={(nv) => setKey(k, nv)} fieldKey={k} depth={depth} />
            </div>
          )
        )}
      </div>
    );

  return depth > 0 ? <div className="rounded-lg border border-[#0A1F1C]/10 bg-[#0A1F1C]/[0.015] p-3">{inner}</div> : inner;
}

function ArrayField({ items, onChange, depth }: { items: JSONValue[]; onChange: (v: JSONValue[]) => void; depth: number }) {
  const allPrimitive = items.every((it) => it === null || typeof it !== "object");

  function updateItem(i: number, v: JSONValue) {
    const next = [...items];
    next[i] = v;
    onChange(next);
  }

  function removeItem(i: number) {
    onChange(items.filter((_, idx) => idx !== i));
  }

  function moveItem(i: number, dir: -1 | 1) {
    const target = i + dir;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    [next[i], next[target]] = [next[target], next[i]];
    onChange(next);
  }

  function addItem() {
    const template = items.length > 0 ? blankClone(items[0]) : allPrimitive ? "" : {};
    onChange([...items, template]);
  }

  if (allPrimitive) {
    return (
      <div className="space-y-1.5">
        {items.map((it, i) => (
          <div key={i} className="flex items-center gap-1.5">
            <div className="flex-1">
              <ContentField value={it} onChange={(v) => updateItem(i, v)} fieldKey={undefined} depth={depth} />
            </div>
            <button type="button" onClick={() => removeItem(i)} className="rounded p-1.5 text-[#B3401F]/70 hover:bg-[#B3401F]/10">
              <Trash2 size={13} />
            </button>
          </div>
        ))}
        <button type="button" onClick={addItem} className="flex items-center gap-1 text-[12px] font-medium text-[#373461] hover:underline">
          <Plus size={12} /> Add item
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {items.map((it, i) => (
        <div key={i} className="rounded-lg border border-[#0A1F1C]/10 bg-[#0A1F1C]/[0.02] p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-[#373461]/60">Item {i + 1}</span>
            <div className="flex items-center gap-1">
              <button type="button" onClick={() => moveItem(i, -1)} disabled={i === 0} className="rounded p-1 text-[#0A1F1C]/40 hover:bg-[#0A1F1C]/8 disabled:opacity-25">
                <ChevronUp size={14} />
              </button>
              <button type="button" onClick={() => moveItem(i, 1)} disabled={i === items.length - 1} className="rounded p-1 text-[#0A1F1C]/40 hover:bg-[#0A1F1C]/8 disabled:opacity-25">
                <ChevronDown size={14} />
              </button>
              <button type="button" onClick={() => removeItem(i)} className="rounded p-1 text-[#B3401F]/70 hover:bg-[#B3401F]/10">
                <Trash2 size={14} />
              </button>
            </div>
          </div>
          <ContentField value={it} onChange={(v) => updateItem(i, v)} fieldKey={undefined} depth={depth + 1} />
        </div>
      ))}
      <button type="button" onClick={addItem} className="flex items-center gap-1 text-[12px] font-medium text-[#373461] hover:underline">
        <Plus size={12} /> Add item
      </button>
    </div>
  );
}

function ContentField({ value, onChange, fieldKey, depth }: { value: JSONValue; onChange: (v: JSONValue) => void; fieldKey: string | undefined; depth: number }) {
  if (Array.isArray(value)) {
    return <ArrayField items={value} onChange={onChange as (v: JSONValue[]) => void} depth={depth} />;
  }

  if (value !== null && typeof value === "object") {
    return <ObjectField obj={value} onChange={onChange as (v: Record<string, JSONValue>) => void} depth={depth + 1} />;
  }

  if (typeof value === "number") {
    return (
      <input
        type="number"
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full rounded-md border border-[#0A1F1C]/12 px-2.5 py-2 text-[13px] text-[#0A1F1C] focus:border-[#373461] focus:outline-none"
      />
    );
  }

  // string, or null treated as an empty string
  const str = value ?? "";

  if (isColorKey(fieldKey)) return <ColorField value={str} onChange={onChange} />;
  if (isImageKey(fieldKey)) return <ImageUrlField value={str} onChange={onChange} />;

  if (isLongTextKey(fieldKey, str)) {
    return (
      <textarea
        value={str}
        onChange={(e) => onChange(e.target.value)}
        rows={3}
        className="w-full rounded-md border border-[#0A1F1C]/12 px-2.5 py-2 text-[13px] text-[#0A1F1C] focus:border-[#373461] focus:outline-none"
      />
    );
  }

  return (
    <input
      value={str}
      onChange={(e) => onChange(e.target.value)}
      className="w-full rounded-md border border-[#0A1F1C]/12 px-2.5 py-2 text-[13px] text-[#0A1F1C] focus:border-[#373461] focus:outline-none"
    />
  );
}

interface GenericContentEditorProps {
  value: JSONValue;
  onChange: (value: JSONValue) => void;
}

// Visual editor for a page section's `content` — replaces the raw JSON
// textarea for editing existing sections. There's no fixed schema (a
// hero is one object, faq_items is a list of 40 question/answer pairs,
// perks is a flat string list), so this infers structure from the
// value itself rather than a per-section-type form: objects become
// labeled fields, arrays become add/reorder/remove lists (of either
// plain inputs or nested cards, depending on what's inside), and
// strings/numbers/booleans/colors/image URLs get an appropriate input.
// "Edit as JSON" stays available as an escape hatch for shapes this
// can't infer cleanly, or for pasting in a bulk edit.
export default function GenericContentEditor({ value, onChange }: GenericContentEditorProps) {
  const [rawMode, setRawMode] = useState(false);
  const [rawText, setRawText] = useState("");
  const [rawError, setRawError] = useState<string | null>(null);

  function enterRawMode() {
    setRawText(JSON.stringify(value, null, 2));
    setRawError(null);
    setRawMode(true);
  }

  function applyRaw() {
    try {
      onChange(JSON.parse(rawText));
      setRawMode(false);
      setRawError(null);
    } catch (e) {
      setRawError(e instanceof Error ? e.message : "Invalid JSON");
    }
  }

  if (rawMode) {
    return (
      <div>
        <label className="mb-1 block text-[11.5px] font-medium uppercase tracking-wide text-[#0A1F1C]/40">Content (JSON)</label>
        <textarea
          value={rawText}
          onChange={(e) => setRawText(e.target.value)}
          rows={14}
          className="w-full rounded-lg border border-[#0A1F1C]/12 p-3 font-mono text-[12.5px] text-[#0A1F1C] focus:border-[#373461] focus:outline-none focus:ring-1 focus:ring-[#373461]/20"
        />
        {rawError && <p className="mt-1 text-[11px] text-[#B3401F]">{rawError}</p>}
        <div className="mt-2 flex gap-2">
          <button type="button" onClick={applyRaw} className="rounded-md bg-[#373461] px-3 py-1.5 text-[12px] font-semibold text-white">
            Apply
          </button>
          <button type="button" onClick={() => setRawMode(false)} className="rounded-md border border-[#0A1F1C]/15 px-3 py-1.5 text-[12px] text-[#0A1F1C]/70">
            Cancel
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <label className="block text-[11.5px] font-medium uppercase tracking-wide text-[#0A1F1C]/40">Content</label>
        <button type="button" onClick={enterRawMode} className="text-[11px] font-medium text-[#373461]/70 hover:underline">
          Edit as JSON
        </button>
      </div>
      <ContentField value={value ?? {}} onChange={onChange} fieldKey={undefined} depth={0} />
    </div>
  );
}
