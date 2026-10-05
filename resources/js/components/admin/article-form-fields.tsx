import { useState } from "react";
import { FloatingInput, FloatingSelect, FloatingTextarea } from "@/components/admin/floating-field";
import ArticleBodyEditor, { BodyBlock } from "@/components/admin/article-body-editor";

export interface ArticleFormData {
  type: string;
  title: string;
  category: string;
  excerpt: string;
  published_at: string;
  read_time: string;
  views: string;
  photo: string;
  photo_file: File | null;
  icon: string;
  color: string;
  chapters: string;
  tags: string;
  body: BodyBlock[];
  featured: boolean;
  is_published: boolean;
  sort_order: string;
  author_name: string;
  author_role: string;
  author_initials: string;
  author_color: string;
}

interface ArticleFormFieldsProps {
  data: ArticleFormData;
  setData: (key: keyof ArticleFormData, value: ArticleFormData[keyof ArticleFormData]) => void;
  errors: Partial<Record<string, string>>;
  types: Record<string, string>;
  /** Existing photo URL to preview when no new file has been picked yet (edit mode). */
  existingPhotoUrl?: string;
}

// Shared by the create and edit modals — the field set depends on
// `data.type`: blog_article and document_template are long-form pieces
// with an author byline and view count; guide is a chaptered walkthrough
// with an icon instead. Every type shares title/category/excerpt/tags/body.
// No slug field — the server derives it from the title (see
// ArticleController::uniqueSlugFor).
export default function ArticleFormFields({ data, setData, errors, types, existingPhotoUrl }: ArticleFormFieldsProps) {
  const isGuide = data.type === "guide";
  const hasAuthor = data.type === "blog_article" || data.type === "document_template";

  const [photoPreview, setPhotoPreview] = useState<string | null>(null);

  function handlePhotoFile(file: File | null) {
    setData("photo_file", file);
    if (file) {
      setPhotoPreview(URL.createObjectURL(file));
    } else {
      setPhotoPreview(null);
    }
  }

  const previewSrc = photoPreview || data.photo || existingPhotoUrl || null;

  return (
    <div className="space-y-3">
      <FloatingSelect
        id="type"
        label="Content type"
        value={data.type}
        onChange={(e) => setData("type", e.target.value)}
        error={errors.type}
        required
      >
        {Object.entries(types).map(([key, label]) => (
          <option key={key} value={key}>{label}</option>
        ))}
      </FloatingSelect>

      <FloatingInput
        id="title" label="Title"
        value={data.title}
        onChange={(e) => setData("title", e.target.value)}
        error={errors.title}
        required
      />
      <p className="-mt-2 text-[11px] text-[#0A1F1C]/40">
        The page URL is generated from this automatically — no need to set one.
      </p>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <FloatingInput
          id="category" label={isGuide ? "Category (unused for guides)" : "Category (matches the page's category list)"}
          value={data.category}
          onChange={(e) => setData("category", e.target.value)}
          error={errors.category}
          disabled={isGuide}
        />
        <FloatingInput
          id="read_time" label="Read time (e.g. '8 min read')"
          value={data.read_time}
          onChange={(e) => setData("read_time", e.target.value)}
          error={errors.read_time}
        />
      </div>

      {/* Cover image — an uploaded file always takes priority over the URL below when both are set (see ArticleController::resolvePhoto). */}
      <div className="rounded-lg border border-[#0A1F1C]/8 p-3">
        <p className="mb-2 text-[11.5px] font-medium uppercase tracking-wide text-[#0A1F1C]/40">Cover image</p>
        <div className="flex items-start gap-3">
          {previewSrc && (
            <img src={previewSrc} alt="Cover preview" className="h-16 w-16 shrink-0 rounded-md object-cover" />
          )}
          <div className="flex-1 space-y-2">
            <input
              type="file"
              accept="image/*"
              onChange={(e) => handlePhotoFile(e.target.files?.[0] ?? null)}
              className="block w-full text-[12.5px] text-[#0A1F1C]/70 file:mr-3 file:rounded-md file:border-0 file:bg-[#373461] file:px-3 file:py-1.5 file:text-[12px] file:font-semibold file:text-white"
            />
            {errors.photo_file && <p className="text-[11px] text-[#B3401F]">{errors.photo_file}</p>}
            <FloatingInput
              id="photo" label="…or paste an image URL"
              value={data.photo}
              onChange={(e) => setData("photo", e.target.value)}
              error={errors.photo}
              disabled={!!data.photo_file}
            />
          </div>
        </div>
      </div>

      <FloatingTextarea
        id="excerpt" label={isGuide ? "Description" : "Excerpt"} rows={3}
        value={data.excerpt}
        onChange={(e) => setData("excerpt", e.target.value)}
        error={errors.excerpt}
      />

      {isGuide ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <FloatingInput
            id="chapters" label="Chapters" type="number" min={1}
            value={data.chapters}
            onChange={(e) => setData("chapters", e.target.value)}
            error={errors.chapters}
          />
          <FloatingInput
            id="icon" label="Icon (Lucide name, e.g. 'Building2')"
            value={data.icon}
            onChange={(e) => setData("icon", e.target.value)}
            error={errors.icon}
          />
          <FloatingInput
            id="color" label="Accent color (hex)"
            value={data.color}
            onChange={(e) => setData("color", e.target.value)}
            error={errors.color}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <FloatingInput
            id="published_at" label="Published date" type="date"
            value={data.published_at}
            onChange={(e) => setData("published_at", e.target.value)}
            error={errors.published_at}
          />
          <FloatingInput
            id="views" label="Views (display only, e.g. '4,821')"
            value={data.views}
            onChange={(e) => setData("views", e.target.value)}
            error={errors.views}
          />
        </div>
      )}

      {hasAuthor && (
        <div className="rounded-lg border border-[#0A1F1C]/8 p-3">
          <p className="mb-2 text-[11.5px] font-medium uppercase tracking-wide text-[#0A1F1C]/40">Author</p>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <FloatingInput
              id="author_name" label="Name"
              value={data.author_name}
              onChange={(e) => setData("author_name", e.target.value)}
              error={errors.author_name}
            />
            <FloatingInput
              id="author_role" label="Role (e.g. 'CEO, Formation')"
              value={data.author_role}
              onChange={(e) => setData("author_role", e.target.value)}
              error={errors.author_role}
            />
            <FloatingInput
              id="author_initials" label="Initials (optional, e.g. 'AO')"
              value={data.author_initials}
              onChange={(e) => setData("author_initials", e.target.value)}
              error={errors.author_initials}
            />
            <div>
              <label className="mb-1 block text-[11px] text-[#0A1F1C]/50">Avatar color</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={/^#[0-9a-fA-F]{6}$/.test(data.author_color) ? data.author_color : "#373461"}
                  onChange={(e) => setData("author_color", e.target.value)}
                  className="h-9 w-11 shrink-0 cursor-pointer rounded-md border border-[#0A1F1C]/12 bg-white p-0.5"
                />
                <input
                  value={data.author_color}
                  onChange={(e) => setData("author_color", e.target.value)}
                  placeholder="#373461"
                  className="w-full rounded-md border border-[#0A1F1C]/12 px-2.5 py-2 text-[13px] text-[#0A1F1C] focus:border-[#373461] focus:outline-none"
                />
              </div>
              {errors.author_color && <p className="mt-1 text-[11px] text-[#B3401F]">{errors.author_color}</p>}
            </div>
          </div>
        </div>
      )}

      <FloatingInput
        id="tags" label="Tags (comma-separated)"
        value={data.tags}
        onChange={(e) => setData("tags", e.target.value)}
        error={errors.tags}
      />

      <ArticleBodyEditor blocks={data.body} onChange={(blocks) => setData("body", blocks)} />

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <FloatingInput
          id="sort_order" label="Sort order (lower shows first)" type="number" min={0}
          value={data.sort_order}
          onChange={(e) => setData("sort_order", e.target.value)}
          error={errors.sort_order}
        />
        <label className="flex items-center gap-2 text-[13px] text-[#0A1F1C]/70">
          <input type="checkbox" checked={data.featured} onChange={(e) => setData("featured", e.target.checked)} />
          Featured {isGuide && <span className="text-[#0A1F1C]/40">(unused for guides)</span>}
        </label>
        <label className="flex items-center gap-2 text-[13px] text-[#0A1F1C]/70">
          <input type="checkbox" checked={data.is_published} onChange={(e) => setData("is_published", e.target.checked)} />
          Published (visible on the live site)
        </label>
      </div>
    </div>
  );
}
