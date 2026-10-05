import { Head, Link, router, useForm } from "@inertiajs/react";
import { FormEvent } from "react";
import { ArrowLeft, Trash2 } from "lucide-react";
import ArticleFormFields, { ArticleFormData } from "@/components/admin/article-form-fields";
import { route } from "ziggy-js";

interface ArticleRecord {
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
  body: string; // pre-flattened to a JSON string by the controller
  featured: boolean;
  is_published: boolean;
  sort_order: number;
  author_name: string;
  author_role: string;
  author_initials: string;
  author_color: string;
}

interface EditProps {
  article: ArticleRecord;
  types: Record<string, string>;
}

export default function Edit({ article, types }: EditProps) {
  const { data, setData, put, processing, errors } = useForm<ArticleFormData>({
    type: article.type,
    title: article.title,
    slug: article.slug,
    category: article.category ?? "",
    excerpt: article.excerpt ?? "",
    // Eloquent's date cast serializes as an ISO timestamp — <input type="date">
    // only accepts the first 10 chars (YYYY-MM-DD).
    published_at: article.published_at ? article.published_at.slice(0, 10) : "",
    read_time: article.read_time ?? "",
    views: article.views ?? "",
    photo: article.photo ?? "",
    icon: article.icon ?? "",
    color: article.color ?? "#373461",
    chapters: article.chapters ? String(article.chapters) : "",
    tags: article.tags,
    body: article.body,
    featured: article.featured,
    is_published: article.is_published,
    sort_order: String(article.sort_order),
    author_name: article.author_name,
    author_role: article.author_role,
    author_initials: article.author_initials,
    author_color: article.author_color,
  });

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    put(route("admin.articles.update", article.id));
  }

  function destroy() {
    if (confirm(`Delete "${article.title}"? This can't be undone.`)) {
      router.delete(route("admin.articles.destroy", article.id));
    }
  }

  return (
    <>
      <Head title={`Edit ${article.title}`} />

      <div className="mb-3 md:mb-4">
        <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">Edit Article</h1>
        <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">{article.title}</p>
      </div>

      <div className="mb-4 flex items-center justify-between">
        <Link href={route("admin.articles.index")} className="inline-flex items-center gap-1 text-[13px] text-[#0A1F1C]/50 hover:text-[#0A1F1C]">
          <ArrowLeft size={14} /> Back to articles
        </Link>
        <button onClick={destroy} className="flex items-center gap-1.5 rounded-lg p-1.5 text-[#B3401F] hover:bg-[#B3401F]/10 text-[13px]">
          <Trash2 size={15} /> Delete
        </button>
      </div>

      <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-5">
        <h2 className="mb-4 font-serif text-[16px] font-semibold text-[#0A1F1C]">Edit article</h2>
        <form onSubmit={submit}>
          <ArticleFormFields
            data={data}
            setData={(key, value) => setData(key, value as never)}
            errors={errors}
            types={types}
          />
          <button disabled={processing} className="mt-4 w-full rounded-lg bg-[#373461] py-2.5 text-[13.5px] font-semibold text-white disabled:opacity-50 md:w-auto md:px-6">
            {processing ? "Saving…" : "Save changes"}
          </button>
        </form>
      </div>
    </>
  );
}

Edit.layout = {
  breadcrumbs: [
    { title: "Articles", href: "/admin/articles" },
    { title: "Edit article", href: "#" },
  ],
};
