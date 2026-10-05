<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Article;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Manages the three long-form content types the marketing site shows:
 * blog posts, business guides (shared by blog.tsx and document-templates.tsx
 * — one edit updates both), and document template articles.
 *
 * Create/edit both happen as modals on the Index page (see admin/articles/
 * Index.tsx) — same pattern as Services, Packages, Vendors, etc. — rather
 * than separate pages, which is why index() returns full editable data
 * for every row (toAdminArray()), not just list-display summary fields.
 */
class ArticleController extends Controller
{
    public function index(Request $request): Response
    {
        $type = $request->string('type')->toString() ?: null;

        $articles = Article::query()
            ->when($type, fn ($query) => $query->ofType($type))
            ->when($request->string('search')->toString(), function ($query, $search) {
                $query->where(function ($q) use ($search) {
                    $q->where('title', 'like', "%{$search}%")
                        ->orWhere('category', 'like', "%{$search}%");
                });
            })
            ->orderByDesc('featured')
            ->orderBy('sort_order')
            ->orderByDesc('published_at')
            ->paginate(20)
            ->withQueryString()
            ->through(fn (Article $article) => $article->toAdminArray());

        return Inertia::render('admin/articles/Index', [
            'articles' => $articles,
            'types' => Article::TYPES,
            'filters' => $request->only(['search', 'type']),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $this->validateArticle($request);
        $validated['slug'] = $this->uniqueSlugFor($validated['title'], $validated['type']);
        $validated['photo'] = $this->resolvePhoto($request, $validated['photo'] ?? null);

        Article::create($validated);

        return back()->with('success', 'Article created.');
    }

    public function update(Request $request, Article $article): RedirectResponse
    {
        $validated = $this->validateArticle($request, $article);
        // Slug is set once at creation and left alone on edit — a title
        // tweak shouldn't silently change the article's URL out from
        // under anything already linking to it.
        $validated['photo'] = $this->resolvePhoto($request, $validated['photo'] ?? $article->photo);

        $article->update($validated);

        return back()->with('success', 'Article updated.');
    }

    public function destroy(Article $article): RedirectResponse
    {
        $article->delete();

        return back()->with('success', 'Article deleted.');
    }

    /**
     * Every type shares the same table/form, so validation stays in one
     * place. `tags` arrives as a comma list (see article-form-fields.tsx)
     * and is split into an array here; `body` arrives as a real array
     * already — the admin form is a block editor operating on actual
     * JS state, not a JSON textarea, so Inertia's multipart encoding
     * reconstructs it as a proper nested array server-side with no
     * decode step needed. `author_*` fields fold into one `author`
     * JSON column. `slug` is deliberately not accepted from the request
     * at all — see store()/update() for where it's actually set.
     */
    protected function validateArticle(Request $request, ?Article $ignore = null): array
    {
        $validated = $request->validate([
            'type' => ['required', 'string', Rule::in(array_keys(Article::TYPES))],
            'title' => ['required', 'string', 'max:255'],
            'category' => ['nullable', 'string', 'max:255'],
            'excerpt' => ['nullable', 'string', 'max:2000'],
            'published_at' => ['nullable', 'date'],
            'read_time' => ['nullable', 'string', 'max:50'],
            'views' => ['nullable', 'string', 'max:50'],
            'photo' => ['nullable', 'string', 'max:2000'],
            'photo_file' => ['nullable', 'image', 'max:4096'],
            'icon' => ['nullable', 'string', 'max:100'],
            'color' => ['nullable', 'string', 'max:20'],
            'chapters' => ['nullable', 'integer', 'min:1'],
            'tags' => ['nullable', 'string'],
            'body' => ['nullable', 'array'],
            'body.*.type' => ['required', 'string', Rule::in(['para', 'heading', 'list', 'cta'])],
            'body.*.text' => ['nullable', 'string'],
            'body.*.href' => ['nullable', 'string', 'max:2000'],
            'body.*.items' => ['nullable', 'array'],
            'body.*.items.*' => ['nullable', 'string'],
            'featured' => ['boolean'],
            'is_published' => ['boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
            'author_name' => ['nullable', 'string', 'max:255'],
            'author_role' => ['nullable', 'string', 'max:255'],
            'author_initials' => ['nullable', 'string', 'max:5'],
            'author_color' => ['nullable', 'string', 'max:20'],
        ]);

        $validated['tags'] = collect(explode(',', $validated['tags'] ?? ''))
            ->map(fn ($tag) => trim($tag))
            ->filter()
            ->values()
            ->all();

        $validated['body'] = $validated['body'] ?? [];

        $validated['author'] = $validated['author_name'] ? [
            'name' => $validated['author_name'],
            'role' => $validated['author_role'] ?? '',
            'initials' => $validated['author_initials'] ?: Str::of($validated['author_name'])->explode(' ')->map(fn ($w) => Str::substr($w, 0, 1))->join(''),
            'color' => $validated['author_color'] ?: '#373461',
        ] : null;

        unset($validated['author_name'], $validated['author_role'], $validated['author_initials'], $validated['author_color'], $validated['photo_file']);

        $validated['featured'] = $request->boolean('featured');
        $validated['is_published'] = $request->boolean('is_published', true);
        $validated['sort_order'] = $validated['sort_order'] ?? 0;

        return $validated;
    }

    /**
     * "Add image uploader for the cover image along with the cover URL"
     * — an uploaded file always wins over the typed URL when both are
     * present, since submitting a new file is a clearer signal of intent
     * than a URL field that was probably just left showing the old value.
     * Stored on the public disk (storage/app/public, symlinked via
     * `php artisan storage:link`) since these need to be viewable on the
     * live marketing pages, not gated behind auth like the admin
     * document uploads elsewhere in this app.
     */
    protected function resolvePhoto(Request $request, ?string $fallbackUrl): ?string
    {
        if ($request->hasFile('photo_file')) {
            $path = $request->file('photo_file')->store('articles', 'public');

            return Storage::disk('public')->url($path);
        }

        return $fallbackUrl;
    }

    /**
     * "do not get slug from user, rather convert the title to a usable
     * slug" — generated once at creation (see update()'s docblock for
     * why it's untouched after that), disambiguated within its type only
     * (a blog_article and a guide can share a slug; two guides can't).
     */
    protected function uniqueSlugFor(string $title, string $type): string
    {
        $base = Str::slug($title) ?: 'article';
        $slug = $base;
        $suffix = 2;

        while (Article::where('type', $type)->where('slug', $slug)->exists()) {
            $slug = "{$base}-{$suffix}";
            $suffix++;
        }

        return $slug;
    }
}
