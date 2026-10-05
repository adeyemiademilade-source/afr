import { ChevronUp, ChevronDown, Trash2, Plus, GripVertical } from "lucide-react";

export type BodyBlock = {
  type: "para" | "heading" | "list" | "cta";
  text?: string;
  href?: string;
  items?: string[];
};

interface ArticleBodyEditorProps {
  blocks: BodyBlock[];
  onChange: (blocks: BodyBlock[]) => void;
}

const BLOCK_LABELS: Record<BodyBlock["type"], string> = {
  para: "Paragraph",
  heading: "Heading",
  list: "Bullet list",
  cta: "Button",
};

const EMPTY_BLOCK: Record<BodyBlock["type"], BodyBlock> = {
  para: { type: "para", text: "" },
  heading: { type: "heading", text: "" },
  list: { type: "list", items: [""] },
  cta: { type: "cta", text: "", href: "" },
};

// Visual, WYSIWYG-style editor for the `body` column — a plain
// contentEditable/HTML editor isn't the right fit here since body is
// stored as an array of typed blocks (para/heading/list/cta), not raw
// HTML, so this edits that array directly: add, remove, reorder, and
// fill in each block's own fields, rather than a JSON textarea.
export default function ArticleBodyEditor({ blocks, onChange }: ArticleBodyEditorProps) {
  function updateBlock(index: number, patch: Partial<BodyBlock>) {
    onChange(blocks.map((b, i) => (i === index ? { ...b, ...patch } : b)));
  }

  function removeBlock(index: number) {
    onChange(blocks.filter((_, i) => i !== index));
  }

  function moveBlock(index: number, dir: -1 | 1) {
    const target = index + dir;
    if (target < 0 || target >= blocks.length) return;
    const next = [...blocks];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  }

  function addBlock(type: BodyBlock["type"]) {
    onChange([...blocks, { ...EMPTY_BLOCK[type] }]);
  }

  function updateListItem(blockIndex: number, itemIndex: number, value: string) {
    const items = [...(blocks[blockIndex].items ?? [])];
    items[itemIndex] = value;
    updateBlock(blockIndex, { items });
  }

  function addListItem(blockIndex: number) {
    updateBlock(blockIndex, { items: [...(blocks[blockIndex].items ?? []), ""] });
  }

  function removeListItem(blockIndex: number, itemIndex: number) {
    updateBlock(blockIndex, { items: (blocks[blockIndex].items ?? []).filter((_, i) => i !== itemIndex) });
  }

  return (
    <div>
      <label className="mb-1.5 block text-[11.5px] font-medium uppercase tracking-wide text-[#0A1F1C]/40">
        Body content
      </label>

      <div className="space-y-2.5">
        {blocks.map((block, i) => (
          <div key={i} className="rounded-lg border border-[#0A1F1C]/10 bg-[#0A1F1C]/[0.015] p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#373461]/70">
                <GripVertical size={12} className="text-[#0A1F1C]/25" />
                {BLOCK_LABELS[block.type]}
              </span>
              <div className="flex items-center gap-1">
                <button type="button" onClick={() => moveBlock(i, -1)} disabled={i === 0} className="rounded p-1 text-[#0A1F1C]/40 hover:bg-[#0A1F1C]/8 disabled:opacity-25">
                  <ChevronUp size={14} />
                </button>
                <button type="button" onClick={() => moveBlock(i, 1)} disabled={i === blocks.length - 1} className="rounded p-1 text-[#0A1F1C]/40 hover:bg-[#0A1F1C]/8 disabled:opacity-25">
                  <ChevronDown size={14} />
                </button>
                <button type="button" onClick={() => removeBlock(i)} className="rounded p-1 text-[#B3401F]/70 hover:bg-[#B3401F]/10">
                  <Trash2 size={14} />
                </button>
              </div>
            </div>

            {(block.type === "para" || block.type === "heading") && (
              <textarea
                value={block.text ?? ""}
                onChange={(e) => updateBlock(i, { text: e.target.value })}
                rows={block.type === "heading" ? 2 : 4}
                placeholder={block.type === "heading" ? "Heading text…" : "Paragraph text…"}
                className="w-full rounded-md border border-[#0A1F1C]/12 bg-white px-2.5 py-2 text-[13px] text-[#0A1F1C] focus:border-[#373461] focus:outline-none"
              />
            )}

            {block.type === "list" && (
              <div className="space-y-1.5">
                {(block.items ?? []).map((item, itemIdx) => (
                  <div key={itemIdx} className="flex items-center gap-1.5">
                    <span className="text-[#0A1F1C]/30">•</span>
                    <input
                      value={item}
                      onChange={(e) => updateListItem(i, itemIdx, e.target.value)}
                      placeholder="List item…"
                      className="flex-1 rounded-md border border-[#0A1F1C]/12 bg-white px-2.5 py-1.5 text-[13px] text-[#0A1F1C] focus:border-[#373461] focus:outline-none"
                    />
                    <button type="button" onClick={() => removeListItem(i, itemIdx)} className="rounded p-1 text-[#B3401F]/70 hover:bg-[#B3401F]/10">
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
                <button type="button" onClick={() => addListItem(i)} className="mt-1 flex items-center gap-1 text-[12px] font-medium text-[#373461] hover:underline">
                  <Plus size={12} /> Add item
                </button>
              </div>
            )}

            {block.type === "cta" && (
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                <input
                  value={block.text ?? ""}
                  onChange={(e) => updateBlock(i, { text: e.target.value })}
                  placeholder="Button label…"
                  className="rounded-md border border-[#0A1F1C]/12 bg-white px-2.5 py-1.5 text-[13px] text-[#0A1F1C] focus:border-[#373461] focus:outline-none"
                />
                <input
                  value={block.href ?? ""}
                  onChange={(e) => updateBlock(i, { href: e.target.value })}
                  placeholder="Link (e.g. /packages)…"
                  className="rounded-md border border-[#0A1F1C]/12 bg-white px-2.5 py-1.5 text-[13px] text-[#0A1F1C] focus:border-[#373461] focus:outline-none"
                />
              </div>
            )}
          </div>
        ))}

        {blocks.length === 0 && (
          <p className="rounded-lg border border-dashed border-[#0A1F1C]/15 py-4 text-center text-[12.5px] text-[#0A1F1C]/40">
            No content blocks yet — add one below.
          </p>
        )}
      </div>

      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {(Object.keys(BLOCK_LABELS) as BodyBlock["type"][]).map((type) => (
          <button
            key={type}
            type="button"
            onClick={() => addBlock(type)}
            className="flex items-center gap-1 rounded-full border border-[#373461]/20 px-2.5 py-1 text-[11.5px] font-medium text-[#373461] hover:bg-[#373461]/5"
          >
            <Plus size={11} /> {BLOCK_LABELS[type]}
          </button>
        ))}
      </div>
    </div>
  );
}
