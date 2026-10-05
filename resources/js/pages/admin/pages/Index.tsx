import { Head, Link, router, useForm } from "@inertiajs/react";
import ResponsiveTable, { RowActions } from "@/components/responsive-table";
import { FormEvent, useState } from "react";
import { Plus, Pencil, Trash2, Eye, EyeOff, FileEdit } from "lucide-react";
import Modal from "@/components/admin/modal";
import { FloatingInput } from "@/components/admin/floating-field";
import { route } from "@/lib/route";

interface PageRow {
  id: number;
  slug: string;
  title: string;
  meta_title: string | null;
  template: string;
  is_published: boolean;
  sections_count: number;
  updated_at: string;
}

interface IndexProps {
  pages: PageRow[];
  filters: { search?: string };
}

export default function Index({ pages, filters }: IndexProps) {
  const [creating, setCreating] = useState(false);
  const [search, setSearch] = useState(filters.search ?? "");

  const createForm = useForm({
    slug: "",
    title: "",
    template: "",
    meta_title: "",
    meta_description: "",
    is_published: true as boolean,
  });

  function submitCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    createForm.post(route("admin.pages.store"), {
      onSuccess: () => {
        createForm.reset();
        setCreating(false);
      },
    });
  }

  function applySearch(next: string) {
    setSearch(next);
    router.get(route("admin.pages.index"), { search: next }, { preserveState: true, preserveScroll: true, replace: true });
  }

  function togglePublished(page: PageRow) {
    router.patch(
      route("admin.pages.update", page.slug),
      {
        slug: page.slug,
        title: page.title,
        template: page.template,
        meta_title: page.meta_title,
        is_published: !page.is_published,
      },
      { preserveScroll: true }
    );
  }

  function destroy(page: PageRow) {
    if (confirm(`Delete "${page.title}"? Its ${page.sections_count} content section(s) go with it.`)) {
      router.delete(route("admin.pages.destroy", page.slug), { preserveScroll: true });
    }
  }

  return (
    <>
      <Head title="Website Pages" />

      <div className="mb-3 flex items-start justify-between gap-2 md:mb-5 md:items-center md:gap-3">
        <div>
          <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">Website Pages</h1>
          <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
            Content for every marketing page — home, about, services, team, blog, FAQs, and more.
          </p>
        </div>
        <button
          onClick={() => setCreating(true)}
          className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#373461] px-3 py-1.5 text-[12.5px] font-semibold text-white md:gap-1.5 md:px-4 md:py-2 md:text-[13.5px]"
        >
          <Plus size={14} /> New page
        </button>
      </div>

      <div className="mb-3 md:mb-4">
        <input
          value={search}
          onChange={(e) => applySearch(e.target.value)}
          placeholder="Search pages…"
          className="w-full rounded-xl border border-[#0A1F1C]/12 bg-white px-3 py-1.5 text-[12.5px] md:max-w-xs md:px-3.5 md:py-2 md:text-[13.5px] focus:border-[#373461] focus:outline-none focus:ring-1 focus:ring-[#373461]/20"
        />
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white">
        <ResponsiveTable>
          <thead className="bg-[#0A1F1C]/[0.03] text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">
            <tr>
              <th className="px-4 py-3">Page</th>
              <th className="px-4 py-3">Slug</th>
              <th className="px-4 py-3">Template</th>
              <th className="px-4 py-3">Sections</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {pages.map((page) => (
              <tr key={page.id} className="border-t border-[#0A1F1C]/6">
                <td data-cell="title" className="px-4 py-3 font-medium text-[#0A1F1C]">{page.title}</td>
                <td data-cell="meta" data-label="Slug" className="px-4 py-3 text-[#0A1F1C]/60">/{page.slug === "home" ? "" : page.slug}</td>
                <td data-cell="meta" data-label="Template" className="px-4 py-3 text-[#0A1F1C]/60">{page.template}</td>
                <td data-cell="meta" data-label="Sections" className="px-4 py-3 text-[#0A1F1C]/60">{page.sections_count}</td>
                <td data-cell="status" className="px-4 py-3">
                  <button
                    onClick={() => togglePublished(page)}
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium md:px-2.5 md:py-1 md:text-[11.5px] ${
                      page.is_published ? "bg-[#1F8A4C]/10 text-[#1F8A4C]" : "bg-[#0A1F1C]/8 text-[#0A1F1C]/50"
                    }`}
                  >
                    {page.is_published ? <Eye size={12} /> : <EyeOff size={12} />}
                    {page.is_published ? "Published" : "Draft"}
                  </button>
                </td>
                <td data-cell="actions" className="px-4 py-3">
                  <RowActions
                    label={`Actions for ${page.title}`}
                    actions={[
                      { label: "Edit content", icon: <Pencil size={15} />, tone: "accent", href: route("admin.pages.edit", page.slug) },
                      { label: "Delete", icon: <Trash2 size={15} />, tone: "danger", onClick: () => destroy(page) },
                    ]}
                  />
                </td>
              </tr>
            ))}
            {pages.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-[#0A1F1C]/40">
                  <FileEdit className="mx-auto mb-2" size={22} />
                  No pages found.
                </td>
              </tr>
            )}
          </tbody>
        </ResponsiveTable>
      </div>

      {creating && (
        <Modal title="New page" onClose={() => setCreating(false)} size="xl">
          <form onSubmit={submitCreate} className="space-y-3">
            <FloatingInput
              id="title"
              label="Title (admin label)"
              value={createForm.data.title}
              onChange={(e) => createForm.setData("title", e.target.value)}
              error={createForm.errors.title}
              required
            />
            <FloatingInput
              id="slug"
              label="Slug (route path, e.g. 'about')"
              value={createForm.data.slug}
              onChange={(e) => createForm.setData("slug", e.target.value)}
              error={createForm.errors.slug}
              required
            />
            <FloatingInput
              id="template"
              label="Template (React page component, e.g. 'about')"
              value={createForm.data.template}
              onChange={(e) => createForm.setData("template", e.target.value)}
              error={createForm.errors.template}
              required
            />
            <FloatingInput
              id="meta_title"
              label="Meta title (optional)"
              value={createForm.data.meta_title}
              onChange={(e) => createForm.setData("meta_title", e.target.value)}
              error={createForm.errors.meta_title}
            />
            <label className="flex items-center gap-2 text-[13px] text-[#0A1F1C]/70">
              <input
                type="checkbox"
                checked={createForm.data.is_published}
                onChange={(e) => createForm.setData("is_published", e.target.checked)}
              />
              Published
            </label>
            <button disabled={createForm.processing} className="w-full rounded-lg bg-[#373461] py-1.5 text-[12.5px] font-semibold md:py-2 md:text-[13.5px] text-white disabled:opacity-50">
              {createForm.processing ? "Creating…" : "Create page"}
            </button>
          </form>
        </Modal>
      )}
    </>
  );
}

Index.layout = {
  breadcrumbs: [
    { title: "Website pages", href: "/admin/pages" },
  ],
};
