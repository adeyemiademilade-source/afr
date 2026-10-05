import { Head, Link, router, useForm } from "@inertiajs/react";
import { FormEvent, useState } from "react";
import { ArrowLeft, Plus, Pencil, Trash2, GripVertical, ChevronUp, ChevronDown } from "lucide-react";
import Modal from "@/components/admin/modal";
import { FloatingInput, FloatingSelect, FloatingTextarea } from "@/components/admin/floating-field";
import GenericContentEditor from "@/components/admin/generic-content-editor";
import { route } from "ziggy-js";

interface Section {
  id: number;
  key: string;
  type: string;
  content: unknown;
  sort_order: number;
  is_active: boolean;
}

interface PageDetail {
  id: number;
  slug: string;
  title: string;
  meta_title: string | null;
  meta_description: string | null;
  template: string;
  is_published: boolean;
  sections: Section[];
}

interface EditProps {
  pageRecord: PageDetail;
}

export default function Edit({ pageRecord }: EditProps) {
  const [addingSection, setAddingSection] = useState(false);
  const [editingSection, setEditingSection] = useState<Section | null>(null);

  const metaForm = useForm({
    slug: pageRecord.slug,
    title: pageRecord.title,
    template: pageRecord.template,
    meta_title: pageRecord.meta_title ?? "",
    meta_description: pageRecord.meta_description ?? "",
    is_published: pageRecord.is_published,
  });

  const sectionForm = useForm<{ key: string; type: string; content: unknown; is_active: boolean }>({
    key: "",
    type: "",
    content: "",
    is_active: true,
  });

  function submitMeta(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    metaForm.put(route("admin.pages.update", pageRecord.slug), { preserveScroll: true });
  }

  function openAddSection() {
    sectionForm.reset();
    sectionForm.setData("content", "{\n  \n}");
    setAddingSection(true);
  }

  function submitAddSection(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    sectionForm.post(route("admin.pages.sections.store", pageRecord.slug), {
      preserveScroll: true,
      onSuccess: () => setAddingSection(false),
    });
  }

  function openEditSection(section: Section) {
    setEditingSection(section);
    sectionForm.setData({
      key: section.key,
      type: section.type,
      // A real value (object/array/etc), not a JSON string — the visual
      // editor below operates on it directly. Only the "add new
      // section" flow still deals in raw JSON text (see openAddSection),
      // since there's no existing shape to build a form from yet.
      content: section.content,
      is_active: section.is_active,
    });
  }

  function submitEditSection(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editingSection) return;
    sectionForm.put(route("admin.pages.sections.update", [pageRecord.slug, editingSection.id]), {
      preserveScroll: true,
      onSuccess: () => setEditingSection(null),
    });
  }

  function destroySection(section: Section) {
    if (confirm(`Remove the "${section.key}" section? This can't be undone.`)) {
      router.delete(route("admin.pages.sections.destroy", [pageRecord.slug, section.id]), { preserveScroll: true });
    }
  }

  function move(section: Section, direction: -1 | 1) {
    const ordered = [...pageRecord.sections].sort((a, b) => a.sort_order - b.sort_order);
    const index = ordered.findIndex((s) => s.id === section.id);
    const swapWith = index + direction;
    if (swapWith < 0 || swapWith >= ordered.length) return;

    [ordered[index], ordered[swapWith]] = [ordered[swapWith], ordered[index]];

    router.post(
      route("admin.pages.sections.reorder", pageRecord.slug),
      { order: ordered.map((s) => s.id) },
      { preserveScroll: true }
    );
  }

  const sections = [...pageRecord.sections].sort((a, b) => a.sort_order - b.sort_order);

  return (
    <>
      <Head title={`Edit ${pageRecord.title}`} />

      <div className="mb-3 md:mb-4">
        <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">Edit Page</h1>
        <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">{pageRecord.title}</p>
      </div>

      <Link href={route("admin.pages.index")} className="mb-3 inline-flex items-center gap-1 text-[12.5px] text-[#0A1F1C]/50 hover:text-[#0A1F1C] md:mb-4 md:text-[13px]">
        <ArrowLeft size={14} /> Back to pages
      </Link>

      {/* Page meta */}
      <div className="mb-4 rounded-2xl border border-[#0A1F1C]/8 bg-white p-4 md:mb-6 md:p-5">
        <h2 className="mb-3 font-serif text-[15px] md:mb-4 md:text-[16px] font-semibold text-[#0A1F1C]">Page settings</h2>
        <form onSubmit={submitMeta} className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <FloatingInput
            id="title" label="Title (admin label)"
            value={metaForm.data.title}
            onChange={(e) => metaForm.setData("title", e.target.value)}
            error={metaForm.errors.title}
          />
          <FloatingInput
            id="slug" label="Slug (route path)"
            value={metaForm.data.slug}
            onChange={(e) => metaForm.setData("slug", e.target.value)}
            error={metaForm.errors.slug}
          />
          <FloatingInput
            id="template" label="Template (React component)"
            value={metaForm.data.template}
            onChange={(e) => metaForm.setData("template", e.target.value)}
            error={metaForm.errors.template}
          />
          <FloatingInput
            id="meta_title" label="Meta title (SEO)"
            value={metaForm.data.meta_title}
            onChange={(e) => metaForm.setData("meta_title", e.target.value)}
            error={metaForm.errors.meta_title}
          />
          <div className="md:col-span-2">
            <FloatingTextarea
              id="meta_description" label="Meta description (SEO)" rows={2}
              value={metaForm.data.meta_description}
              onChange={(e) => metaForm.setData("meta_description", e.target.value)}
              error={metaForm.errors.meta_description}
            />
          </div>
          <label className="flex items-center gap-2 text-[13px] text-[#0A1F1C]/70">
            <input type="checkbox" checked={metaForm.data.is_published} onChange={(e) => metaForm.setData("is_published", e.target.checked)} />
            Published
          </label>
          <div className="md:col-span-2">
            <button disabled={metaForm.processing} className="w-full rounded-xl bg-[#373461] px-3 py-2 text-[12.5px] font-semibold text-white md:w-auto md:px-4 md:text-[13.5px] disabled:opacity-50">
              {metaForm.processing ? "Saving…" : "Save page settings"}
            </button>
          </div>
        </form>
      </div>

      {/* Sections */}
      <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-4 md:p-5">
        <div className="mb-3 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3 md:mb-4">
          <div className="min-w-0">
            <h2 className="font-serif text-[15px] md:text-[16px] font-semibold text-[#0A1F1C]">Content sections</h2>
            <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[12.5px]">
              Each section is a block of content the "{pageRecord.template}" page reads by its key (e.g. "hero", "faq_items").
            </p>
          </div>
          <button onClick={openAddSection} className="inline-flex w-full shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#373461] px-3 py-2 text-[12.5px] font-semibold text-white sm:w-auto md:px-4 md:text-[13.5px]">
            <Plus size={15} /> Add section
          </button>
        </div>

        <div className="divide-y divide-[#0A1F1C]/6">
          {sections.map((section, i) => (
            <div key={section.id} className="flex items-center gap-1.5 py-2.5 md:gap-3 md:py-3">
              <div className="flex shrink-0 flex-col text-[#0A1F1C]/40 md:text-[#0A1F1C]/30">
                <button aria-label="Move up" disabled={i === 0} onClick={() => move(section, -1)} className="rounded p-0.5 disabled:opacity-20">
                  <ChevronUp size={16} />
                </button>
                <button aria-label="Move down" disabled={i === sections.length - 1} onClick={() => move(section, 1)} className="rounded p-0.5 disabled:opacity-20">
                  <ChevronDown size={16} />
                </button>
              </div>
              <GripVertical size={15} className="hidden shrink-0 text-[#0A1F1C]/20 md:block" />
              <div className="min-w-0 flex-1">
                <p className="break-words text-[13px] font-medium text-[#0A1F1C] md:text-[13.5px]">
                  {section.key}
                  {!section.is_active && <span className="ml-2 rounded-full bg-[#0A1F1C]/8 px-2 py-0.5 text-[10.5px] text-[#0A1F1C]/50">inactive</span>}
                </p>
                <p className="truncate text-[11.5px] text-[#0A1F1C]/45 md:text-[12px]">{section.type}</p>
              </div>
              <button aria-label={`Edit ${section.key}`} onClick={() => openEditSection(section)} className="shrink-0 rounded-lg p-2 text-[#373461] hover:bg-[#373461]/10 md:p-1.5">
                <Pencil size={15} />
              </button>
              <button aria-label={`Remove ${section.key}`} onClick={() => destroySection(section)} className="shrink-0 rounded-lg p-2 text-[#B3401F] hover:bg-[#B3401F]/10 md:p-1.5">
                <Trash2 size={15} />
              </button>
            </div>
          ))}
          {sections.length === 0 && <p className="py-8 text-center text-[13px] text-[#0A1F1C]/40">No content sections yet — add one above.</p>}
        </div>
      </div>

      {(addingSection || editingSection) && (
        <Modal
          title={editingSection ? `Edit "${editingSection.key}"` : "Add section"}
          onClose={() => {
            setAddingSection(false);
            setEditingSection(null);
          }}
          size="xl"
        >
          <form onSubmit={editingSection ? submitEditSection : submitAddSection} className="space-y-3">
            <FloatingInput
              id="key" label="Key (used by the page's component, e.g. 'hero')"
              value={sectionForm.data.key}
              onChange={(e) => sectionForm.setData("key", e.target.value)}
              error={sectionForm.errors.key}
              required
            />
            <FloatingInput
              id="type" label="Type (admin label, e.g. 'Hero', 'FAQ list')"
              value={sectionForm.data.type}
              onChange={(e) => sectionForm.setData("type", e.target.value)}
              error={sectionForm.errors.type}
              required
            />
            {editingSection ? (
              <GenericContentEditor
                value={sectionForm.data.content as never}
                onChange={(v) => sectionForm.setData("content", v)}
              />
            ) : (
              <div>
                <label className="mb-1 block text-[11.5px] font-medium uppercase tracking-wide text-[#0A1F1C]/40">Content (JSON)</label>
                <textarea
                  value={sectionForm.data.content as string}
                  onChange={(e) => sectionForm.setData("content", e.target.value)}
                  rows={14}
                  className="w-full rounded-lg border border-[#0A1F1C]/12 p-3 font-mono text-[12.5px] text-[#0A1F1C] focus:border-[#373461] focus:outline-none focus:ring-1 focus:ring-[#373461]/20"
                />
                <p className="mt-1 text-[11px] text-[#0A1F1C]/40">
                  New sections start as JSON since there's no existing shape yet — once saved, editing it uses the visual editor above.
                </p>
              </div>
            )}
            {sectionForm.errors.content && <p className="mt-1 text-[11px] text-[#B3401F]">{sectionForm.errors.content}</p>}
            <label className="flex items-center gap-2 text-[13px] text-[#0A1F1C]/70">
              <input type="checkbox" checked={sectionForm.data.is_active} onChange={(e) => sectionForm.setData("is_active", e.target.checked)} />
              Active (rendered on the live page)
            </label>
            <button disabled={sectionForm.processing} className="w-full rounded-lg bg-[#373461] py-1.5 text-[12.5px] font-semibold md:py-2 md:text-[13.5px] text-white disabled:opacity-50">
              {sectionForm.processing ? "Saving…" : editingSection ? "Save changes" : "Add section"}
            </button>
          </form>
        </Modal>
      )}
    </>
  );
}

Edit.layout = {
  breadcrumbs: [
    { title: "Website pages", href: "/admin/pages" },
    { title: "Edit page", href: "#" },
  ],
};
