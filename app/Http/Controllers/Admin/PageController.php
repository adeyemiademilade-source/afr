<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Page;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class PageController extends Controller
{
    /**
     * Display a listing of every site page — home, about, services,
     * packages, team, blog, faqs, contacts, business-registration,
     * document-templates, etc. — with a section count and published
     * state, so this is the one place content across the whole
     * marketing site is managed from.
     */
    public function index(Request $request): Response
    {
        $pages = Page::query()
            ->withCount('sections')
            ->when($request->string('search')->toString(), function ($query, $search) {
                $query->where(function ($q) use ($search) {
                    $q->where('title', 'like', "%{$search}%")
                        ->orWhere('slug', 'like', "%{$search}%");
                });
            })
            ->orderBy('title')
            ->get();

        return Inertia::render('admin/pages/Index', [
            'pages' => $pages,
            'filters' => $request->only(['search']),
        ]);
    }

    /**
     * Store a newly created page (a new marketing route not yet backed
     * by a pages row — sections are added afterwards from the editor).
     */
    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'slug' => ['required', 'string', 'max:255', 'alpha_dash', 'unique:pages,slug'],
            'title' => ['required', 'string', 'max:255'],
            'meta_title' => ['nullable', 'string', 'max:255'],
            'meta_description' => ['nullable', 'string', 'max:1000'],
            'template' => ['required', 'string', 'max:255'],
            'is_published' => ['boolean'],
        ]);

        $validated['is_published'] = $request->boolean('is_published', true);

        $page = Page::create($validated);

        return redirect()
            ->route('admin.pages.edit', $page)
            ->with('success', 'Page created. Add its content sections below.');
    }

    /**
     * Show a single page with its sections — the main content editor.
     */
    public function edit(Page $page): Response
    {
        $page->load(['sections' => fn ($query) => $query->orderBy('sort_order')]);

        // Prop is named `pageRecord`, not `page` — the admin layout
        // (resources/js/app.tsx) reserves `page` on every admin/* route
        // for its own sidebar/heading string (e.g. "Pages"), and Inertia
        // spreads route props onto the layout wrapper after that value is
        // set, so a `page` key here would silently overwrite it and break
        // AdminLayout's `page.charAt(0)` call.
        return Inertia::render('admin/pages/Edit', [
            'pageRecord' => $page,
        ]);
    }

    /**
     * Update page-level metadata (not its sections — see
     * PageSectionController for that).
     */
    public function update(Request $request, Page $page): RedirectResponse
    {
        $validated = $request->validate([
            'slug' => ['required', 'string', 'max:255', 'alpha_dash', Rule::unique('pages', 'slug')->ignore($page->id)],
            'title' => ['required', 'string', 'max:255'],
            'meta_title' => ['nullable', 'string', 'max:255'],
            'meta_description' => ['nullable', 'string', 'max:1000'],
            'template' => ['required', 'string', 'max:255'],
        ]);

        $validated['is_published'] = $request->boolean('is_published', $page->is_published);

        $page->update($validated);

        return redirect()
            ->route('admin.pages.edit', $page)
            ->with('success', 'Page updated.');
    }

    /**
     * Soft-delete the page and its sections (sections cascade at the DB
     * level; soft-deleting the page keeps it out of the admin list and
     * the public site without losing content).
     */
    public function destroy(Page $page): RedirectResponse
    {
        $page->delete();

        return redirect()
            ->route('admin.pages.index')
            ->with('success', 'Page deleted.');
    }
}
