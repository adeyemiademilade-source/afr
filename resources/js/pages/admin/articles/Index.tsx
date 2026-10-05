import { Head, router, useForm } from "@inertiajs/react";
import ResponsiveTable, { RowActions } from "@/components/responsive-table";
import { FormEvent, useState } from "react";
import { Plus, Pencil, Trash2, Star, Eye, EyeOff, BookOpen } from "lucide-react";
import Modal from "@/components/admin/modal";
import Pagination from "@/components/admin/pagination";
import ArticleFormFields, { ArticleFormData } from "@/components/admin/article-form-fields";
import { BodyBlock } from "@/components/admin/article-body-editor";
import { route } from "ziggy-js";

interface ArticleRow {
  id: number;
  type: string;
  title: string;
  slug: string;
  category: string | null;
  excerpt: string | null;
  published_at: string | null;
  read_time: string | null;
  views: string | null;
  photo: string | null;
  icon: string | null;
  color: string | null;
  chapters: number | null;
  tags: string; // pre-flattened to a comma string by the controller
  body: BodyBlock[];
  featured: boolean;
  is_published: boolean;
  sort_order: number;
  author_name: string;
  author_role: string;
  author_initials: string;
  author_color: string;
  updated_at: string;
}

interface IndexProps {
  articles: {
    data: ArticleRow[];
    from: number | null;
    to: number | null;
    total: number;
    last_page: number;
    links: { url: string | null; label: string; active: boolean }[];
  };
  types: Record<string, string>;
  filters: { search?: string; type?: string };
}

const EMPTY_FORM: ArticleFormData = {
  type: "blog_article",
  title: "",
  category: "",
  excerpt: "",
  published_at: "",
  read_time: "",
  views: "",
  photo: "",
  photo_file: null,
  icon: "",
  color: "#373461",
  chapters: "",
  tags: "",
  body: [],
  featured: false,
  is_published: true,
  sort_order: "0",
  author_name: "",
  author_role: "",
  author_initials: "",
  author_color: "#373461",
};

export default function Index({ articles, types, filters }: IndexProps) {
  const [search, setSearch] = useState(filters.search ?? "");
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<ArticleRow | null>(null);

  const createForm = useForm<ArticleFormData>({ ...EMPTY_FORM });
  const editForm = useForm<ArticleFormData>({ ...EMPTY_FORM });

  function applyFilters(next: { search?: string; type?: string }) {
    router.get(
      route("admin.articles.index"),
      { search: next.search ?? search, type: next.type ?? filters.type ?? "" },
      { preserveState: true, preserveScroll: true, replace: true }
    );
  }

  function applySearch(next: string) {
    setSearch(next);
    applyFilters({ search: next });
  }

  function submitCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    createForm.post(route("admin.articles.store"), {
      forceFormData: true,
      onSuccess: () => {
        createForm.reset();
        createForm.setData({ ...EMPTY_FORM });
        setCreating(false);
      },
    });
  }

  function openEdit(article: ArticleRow) {
    setEditing(article);
    editForm.setData({
      type: article.type,
      title: article.title,
      category: article.category ?? "",
      excerpt: article.excerpt ?? "",
      published_at: article.published_at ?? "",
      read_time: article.read_time ?? "",
      views: article.views ?? "",
      photo: article.photo ?? "",
      photo_file: null,
      icon: article.icon ?? "",
      color: article.color ?? "#373461",
      chapters: article.chapters ? String(article.chapters) : "",
      tags: article.tags,
      body: article.body ?? [],
      featured: article.featured,
      is_published: article.is_published,
      sort_order: String(article.sort_order),
      author_name: article.author_name,
      author_role: article.author_role,
      author_initials: article.author_initials,
      author_color: article.author_color,
    });
  }

  function submitEdit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editing) return; // Guard clause: nothing being edited

    // PUT with a file upload doesn't reliably parse as multipart in PHP,
    // so this spoofs it as POST + _method=put instead — the standard
    // Inertia pattern for "update a form that might include a file".
    editForm.transform((data) => ({ ...data, _method: "put" })).post(route("admin.articles.update", editing.id), {
      forceFormData: true,
      preserveScroll: true,
      onSuccess: () => setEditing(null),
    });
  }

  function destroy(article: ArticleRow) {
    if (confirm(`Delete "${article.title}"? This can't be undone.`)) {
      router.delete(route("admin.articles.destroy", article.id), { preserveScroll: true });
    }
  }

  const activeType = filters.type ?? "";

  return (
    <>
      <Head title="Blog & Guides" />

      <div className="mb-3 md:mb-5 flex items-center justify-between">
        <div>
          <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">Blog & Guides</h1>
          <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
            Blog posts, business guides, and document template articles shown on the Blog and Document Templates pages.
          </p>
        </div>
        <button
          onClick={() => {
            createForm.setData({ ...EMPTY_FORM, type: activeType || "blog_article" });
            setCreating(true);
          }}
          className="flex items-center gap-1.5 rounded-lg bg-[#373461] px-4 py-2 text-[13px] font-semibold text-white"
        >
          <Plus size={15} /> New article
        </button>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <button
          onClick={() => applyFilters({ type: "" })}
          className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-medium transition-colors ${
            activeType === "" ? "bg-[#373461] text-white" : "bg-[#0A1F1C]/6 text-[#0A1F1C]/60 hover:bg-[#0A1F1C]/10"
          }`}
        >
          All types
        </button>
        {Object.entries(types).map(([key, label]) => (
          <button
            key={key}
            onClick={() => applyFilters({ type: key })}
            className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-medium transition-colors ${
              activeType === key ? "bg-[#373461] text-white" : "bg-[#0A1F1C]/6 text-[#0A1F1C]/60 hover:bg-[#0A1F1C]/10"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="mb-4">
        <input
          value={search}
          onChange={(e) => applySearch(e.target.value)}
          placeholder="Search by title or category…"
          className="w-full max-w-xs rounded-lg border border-[#0A1F1C]/12 px-3 py-2 text-[13.5px] text-[#0A1F1C] focus:border-[#373461] focus:outline-none focus:ring-1 focus:ring-[#373461]/20"
        />
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white">
        <ResponsiveTable>
          <thead className="bg-[#0A1F1C]/[0.03] text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">
            <tr>
              <th className="px-4 py-3">Title</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {articles.data.map((article) => (
              <tr key={article.id} className="border-t border-[#0A1F1C]/6">
                <td data-cell="title" className="px-4 py-3 font-medium text-[#0A1F1C]">
                  <div className="flex items-center gap-1.5">
                    {article.featured && <Star size={13} className="shrink-0 fill-[#D4A954] text-[#D4A954]" />}
                    <span className="line-clamp-1">{article.title}</span>
                  </div>
                </td>
                <td data-cell="meta" data-label="Type" className="px-4 py-3 text-[#0A1F1C]/60">{types[article.type] ?? article.type}</td>
                <td data-cell="meta" data-label="Category" className="px-4 py-3 text-[#0A1F1C]/60">{article.category ?? "—"}</td>
                <td data-cell="status" className="px-4 py-3">
                  <span
                    className={`flex w-fit items-center gap-1 rounded-full px-2.5 py-1 text-[11.5px] font-medium ${
                      article.is_published ? "bg-[#1F8A4C]/10 text-[#1F8A4C]" : "bg-[#0A1F1C]/8 text-[#0A1F1C]/50"
                    }`}
                  >
                    {article.is_published ? <Eye size={12} /> : <EyeOff size={12} />}
                    {article.is_published ? "Published" : "Draft"}
                  </span>
                </td>
                <td data-cell="actions" className="px-4 py-3">
                  <RowActions
                    label={`Actions for ${article.title}`}
                    actions={[
                      { label: "Edit", icon: <Pencil size={15} />, tone: "accent", onClick: () => openEdit(article) },
                      { label: "Delete", icon: <Trash2 size={15} />, tone: "danger", onClick: () => destroy(article) },
                    ]}
                  />
                </td>
              </tr>
            ))}
            {articles.data.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-[#0A1F1C]/40">
                  <BookOpen className="mx-auto mb-2" size={22} />
                  No articles found.
                </td>
              </tr>
            )}
          </tbody>
        </ResponsiveTable>
      </div>

      <Pagination paginator={articles} />

      {creating && (
        <Modal title="New article" onClose={() => setCreating(false)}>
          <form onSubmit={submitCreate}>
            <ArticleFormFields
              data={createForm.data}
              setData={(key, value) => createForm.setData(key, value as never)}
              errors={createForm.errors}
              types={types}
            />
            <button disabled={createForm.processing} className="mt-4 w-full rounded-lg bg-[#373461] py-2.5 text-[13.5px] font-semibold text-white disabled:opacity-50">
              {createForm.processing ? "Creating…" : "Create article"}
            </button>
          </form>
        </Modal>
      )}

      {editing && (
        <Modal title={`Edit ${editing.title}`} onClose={() => setEditing(null)}>
          <form onSubmit={submitEdit}>
            <ArticleFormFields
              data={editForm.data}
              setData={(key, value) => editForm.setData(key, value as never)}
              errors={editForm.errors}
              types={types}
              existingPhotoUrl={editing.photo ?? undefined}
            />
            <button disabled={editForm.processing} className="mt-4 w-full rounded-lg bg-[#373461] py-2.5 text-[13.5px] font-semibold text-white disabled:opacity-50">
              {editForm.processing ? "Saving…" : "Save changes"}
            </button>
          </form>
        </Modal>
      )}
    </>
  );
}

Index.layout = {
  breadcrumbs: [
    { title: "Articles", href: "/admin/articles" },
  ],
};
