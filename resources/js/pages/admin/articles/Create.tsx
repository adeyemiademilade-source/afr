import { Head, Link, useForm } from "@inertiajs/react";
import { FormEvent } from "react";
import { ArrowLeft } from "lucide-react";
import ArticleFormFields, { ArticleFormData } from "@/components/admin/article-form-fields";
import { route } from "ziggy-js";

interface CreateProps {
  types: Record<string, string>;
  defaultType: string;
}

export default function Create({ types, defaultType }: CreateProps) {
  const { data, setData, post, processing, errors } = useForm<ArticleFormData>({
    type: defaultType,
    title: "",
    slug: "",
    category: "",
    excerpt: "",
    published_at: "",
    read_time: "",
    views: "",
    photo: "",
    icon: "",
    color: "#373461",
    chapters: "",
    tags: "",
    body: "[]",
    featured: false,
    is_published: true,
    sort_order: "0",
    author_name: "",
    author_role: "",
    author_initials: "",
    author_color: "#373461",
  });

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    post(route("admin.articles.store"));
  }

  return (
    <>
      <Head title="New article" />

      <div className="mb-3 md:mb-4">
        <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">New Article</h1>
        <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
          Publish a new blog post or business guide.
        </p>
      </div>

      <Link href={route("admin.articles.index")} className="mb-4 inline-flex items-center gap-1 text-[13px] text-[#0A1F1C]/50 hover:text-[#0A1F1C]">
        <ArrowLeft size={14} /> Back to articles
      </Link>

      <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-5">
        <h2 className="mb-4 font-serif text-[16px] font-semibold text-[#0A1F1C]">New article</h2>
        <form onSubmit={submit}>
          <ArticleFormFields
            data={data}
            setData={(key, value) => setData(key, value as never)}
            errors={errors}
            types={types}
          />
          <button disabled={processing} className="mt-4 w-full rounded-lg bg-[#373461] py-2.5 text-[13.5px] font-semibold text-white disabled:opacity-50 md:w-auto md:px-6">
            {processing ? "Creating…" : "Create article"}
          </button>
        </form>
      </div>
    </>
  );
}

Create.layout = {
  breadcrumbs: [
    { title: "Articles", href: "/admin/articles" },
    { title: "New article", href: "#" },
  ],
};
