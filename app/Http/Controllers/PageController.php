<?php

namespace App\Http\Controllers;

use App\Models\Article;
use App\Models\Page;
use Inertia\Inertia;
use Inertia\Response;
use Laravel\Fortify\Features;
use Symfony\Component\HttpFoundation\Response as HttpResponse;

class PageController extends Controller
{
    /**
     * The "/" route — same as show(), plus the one prop welcome.tsx needs
     * that isn't page content (whether registration is open at all).
     */
    public function home(): Response
    {
        return $this->show('home', [
            'canRegister' => Features::enabled(Features::registration()),
        ]);
    }

    /**
     * Render a marketing page by its route slug. Looks the Page up,
     * renders its `template` component (the existing .tsx file for that
     * page — the bespoke layout/design isn't changing, only where its
     * content comes from), and passes its active sections as props keyed
     * by section `key`. A page's React component reads e.g.
     * `usePage().props.sections.hero` instead of a hardcoded const.
     *
     * A page that's unpublished or missing renders a 404 rather than
     * falling through to stale hardcoded content, so "delete this page"
     * in the admin actually takes the route down.
     */
    public function show(string $slug, array $extraProps = []): Response
    {
        $page = Page::where('slug', $slug)->where('is_published', true)->first();

        abort_if(! $page, HttpResponse::HTTP_NOT_FOUND);

        $sections = array_merge($page->sectionsForRender(), $this->articleOverridesFor($slug));

        return Inertia::render($page->template, array_merge([
            'page' => [
                'title' => $page->meta_title ?? $page->title,
                'meta_description' => $page->meta_description,
            ],
            'sections' => $sections,
        ], $extraProps));
    }

    /**
     * blog.tsx and document-templates.tsx read their long-form content
     * (`articles`, `guides`) from the Article model now (see Admin >
     * Website Pages > Articles), not from a page_sections JSON blob —
     * these two pages have real per-item structure (author, tags, read
     * time…) that's worth a real form, and 'guides' in particular is one
     * shared pool both pages draw from, so it can't live inside either
     * page's own section list without duplicating it. Every other
     * section on these two pages (hero, newsletter, categories, etc.)
     * still comes from sectionsForRender() as normal — this only
     * replaces those two specific keys, for these two specific slugs.
     */
    protected function articleOverridesFor(string $slug): array
    {
        return match ($slug) {
            'blog' => [
                'articles' => Article::ofType(Article::TYPE_BLOG_ARTICLE)->published()
                    ->orderByDesc('featured')->orderBy('sort_order')->orderByDesc('published_at')
                    ->get()->map->toPublicArray()->all(),
                'guides' => Article::ofType(Article::TYPE_GUIDE)->published()
                    ->orderBy('sort_order')->get()->map->toPublicArray()->all(),
            ],
            'document-templates' => [
                'articles' => Article::ofType(Article::TYPE_DOCUMENT_TEMPLATE)->published()
                    ->orderByDesc('featured')->orderBy('sort_order')->orderByDesc('published_at')
                    ->get()->map->toPublicArray()->all(),
                'guides' => Article::ofType(Article::TYPE_GUIDE)->published()
                    ->orderBy('sort_order')->get()->map->toPublicArray()->all(),
            ],
            default => [],
        };
    }
}
