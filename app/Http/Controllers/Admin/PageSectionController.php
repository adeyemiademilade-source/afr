<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Page;
use App\Models\PageSection;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

class PageSectionController extends Controller
{
    /**
     * Add a new content block to a page. `content` arrives as a JSON
     * string from the admin editor (it's a free-form textarea — section
     * shapes vary too much across pages, from a single hero object to a
     * list of 40 FAQs, for per-field admin forms to make sense as a v1)
     * and is decoded before being cast back to array by the model.
     */
    public function store(Request $request, Page $page): RedirectResponse
    {
        $validated = $this->validateSection($request, $page);

        $validated['sort_order'] = $page->sections()->max('sort_order') + 1;
        $validated['is_active'] = $request->boolean('is_active', true);

        $page->sections()->create($validated);

        return redirect()
            ->route('admin.pages.edit', $page)
            ->with('success', 'Section added.');
    }

    /**
     * Update an existing section's key/type/content/active state.
     */
    public function update(Request $request, Page $page, PageSection $section): RedirectResponse
    {
        abort_unless($section->page_id === $page->id, 404);

        $validated = $this->validateSection($request, $page, $section);
        $validated['is_active'] = $request->boolean('is_active', $section->is_active);

        $section->update($validated);

        return redirect()
            ->route('admin.pages.edit', $page)
            ->with('success', 'Section updated.');
    }

    /**
     * Remove a section from a page entirely (hard delete — sections are
     * cheap to recreate from the admin editor and don't carry the audit
     * weight a page or a business record would).
     */
    public function destroy(Page $page, PageSection $section): RedirectResponse
    {
        abort_unless($section->page_id === $page->id, 404);

        $section->delete();

        return redirect()
            ->route('admin.pages.edit', $page)
            ->with('success', 'Section removed.');
    }

    /**
     * Persist a new section order after a drag-and-drop reorder in the
     * admin editor. Expects `order` as an array of section ids in their
     * new top-to-bottom sequence.
     */
    public function reorder(Request $request, Page $page): RedirectResponse
    {
        $validated = $request->validate([
            'order' => ['required', 'array'],
            'order.*' => ['integer', Rule::exists('page_sections', 'id')->where('page_id', $page->id)],
        ]);

        DB::transaction(function () use ($validated) {
            foreach ($validated['order'] as $index => $sectionId) {
                PageSection::where('id', $sectionId)->update(['sort_order' => $index]);
            }
        });

        return redirect()
            ->route('admin.pages.edit', $page)
            ->with('success', 'Section order updated.');
    }

    /**
     * Upload an image for use inside a section's content (any "photo" /
     * "image" / "cover" / "avatar" / "logo" field — see isImageKey() in
     * generic-content-editor.tsx). Content has no fixed schema, so unlike
     * ArticleController::resolvePhoto there's no dedicated column to
     * write to; instead this just stores the file and hands back a
     * public URL for the admin editor to drop straight into the JSON
     * field as a string, same as if it had been pasted in.
     */
    public function uploadImage(Request $request): JsonResponse
    {
        $request->validate([
            'image' => ['required', 'image', 'max:4096'],
        ]);

        $path = $request->file('image')->store('pages', 'public');

        // Root-relative ("/storage/pages/x.jpg") rather than
        // Storage::url(), which prefixes APP_URL. That prefix gets baked
        // into the saved section content, so a wrong/stale APP_URL on the
        // host (localhost, http vs https, www vs non-www) permanently
        // breaks every image uploaded while it was set.
        return response()->json([
            'url' => '/storage/'.ltrim($path, '/'),
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    protected function validateSection(Request $request, Page $page, ?PageSection $ignore = null): array
    {
        // `content` arrives in one of two shapes depending on which form
        // submitted it: the "add section" textarea sends a raw JSON
        // *string* (there's no existing shape to build a visual editor
        // from yet — see Edit.tsx's openAddSection), while the "edit
        // section" modal's GenericContentEditor operates on — and hands
        // back — a real decoded value (object/array/scalar), which
        // Inertia then sends as actual JSON body content rather than a
        // string. Both are valid inputs; only the string needs decoding.
        $validated = $request->validate([
            'key' => [
                'required', 'string', 'max:255', 'alpha_dash',
                Rule::unique('page_sections', 'key')
                    ->where('page_id', $page->id)
                    ->ignore($ignore?->id),
            ],
            'type' => ['required', 'string', 'max:255'],
            'content' => ['required'],
        ]);

        $content = $validated['content'];

        if (is_string($content)) {
            $decoded = json_decode($content, true);

            if (json_last_error() !== JSON_ERROR_NONE) {
                throw \Illuminate\Validation\ValidationException::withMessages([
                    'content' => 'Content must be valid JSON: '.json_last_error_msg(),
                ]);
            }

            $content = $decoded;
        }

        $validated['content'] = $content;

        return $validated;
    }
}