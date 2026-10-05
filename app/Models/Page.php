<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Page extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'slug',
        'title',
        'meta_title',
        'meta_description',
        'template',
        'is_published',
    ];

    protected $casts = [
        'is_published' => 'boolean',
    ];

    /**
     * Route-model binding by slug rather than id, since every controller
     * that resolves a Page (both admin and the public page renderer)
     * wants it by its front-end route segment.
     */
    public function getRouteKeyName(): string
    {
        return 'slug';
    }

    public function sections(): HasMany
    {
        return $this->hasMany(PageSection::class)->orderBy('sort_order');
    }

    /**
     * Only the sections meant to actually render — used by the public
     * page controller, as distinct from sections() which the admin
     * editor uses so it can also show/manage inactive blocks.
     */
    public function activeSections(): HasMany
    {
        return $this->sections()->where('is_active', true);
    }

    /**
     * Sections keyed by their `key`, each as its bare `content` array —
     * the exact shape the public page's Inertia props want, e.g.
     * ['hero' => [...], 'faq_items' => [...]].
     */
    public function sectionsForRender(): array
    {
        return $this->activeSections()
            ->get()
            ->mapWithKeys(fn (PageSection $section) => [$section->key => $section->content])
            ->all();
    }
}
