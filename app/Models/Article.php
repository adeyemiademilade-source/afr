<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Article extends Model
{
    use SoftDeletes;

    public const TYPE_BLOG_ARTICLE = 'blog_article';
    public const TYPE_GUIDE = 'guide';
    public const TYPE_DOCUMENT_TEMPLATE = 'document_template';

    public const TYPES = [
        self::TYPE_BLOG_ARTICLE => 'Blog article',
        self::TYPE_GUIDE => 'Business guide',
        self::TYPE_DOCUMENT_TEMPLATE => 'Document template article',
    ];

    protected $fillable = [
        'type', 'title', 'slug', 'category', 'excerpt', 'author',
        'published_at', 'read_time', 'views', 'photo', 'icon', 'color',
        'chapters', 'tags', 'body', 'featured', 'is_published', 'sort_order',
    ];

    protected $casts = [
        'author' => 'array',
        'tags' => 'array',
        'body' => 'array',
        'published_at' => 'date',
        'featured' => 'boolean',
        'is_published' => 'boolean',
    ];

    public function scopeOfType(Builder $query, string $type): Builder
    {
        return $query->where('type', $type);
    }

    public function scopePublished(Builder $query): Builder
    {
        return $query->where('is_published', true);
    }

    /**
     * Full editable shape for the admin list/edit modal (see
     * ArticleController::index() and admin/articles/Index.tsx) — unlike
     * toPublicArray(), this isn't shaped per-type, since the same form
     * fields are shown (disabled where irrelevant) regardless of type.
     * `tags` is flattened to a comma string and `author` to flat
     * author_* fields to match the form's plain inputs; `body` stays a
     * real array since the form edits it as one via a block editor, not
     * a JSON textarea.
     */
    public function toAdminArray(): array
    {
        return [
            'id' => $this->id,
            'type' => $this->type,
            'title' => $this->title,
            'slug' => $this->slug,
            'category' => $this->category,
            'excerpt' => $this->excerpt,
            'published_at' => $this->published_at?->format('Y-m-d'),
            'read_time' => $this->read_time,
            'views' => $this->views,
            'photo' => $this->photo,
            'icon' => $this->icon,
            'color' => $this->color,
            'chapters' => $this->chapters,
            'tags' => implode(', ', $this->tags ?? []),
            'body' => $this->body ?? [],
            'featured' => $this->featured,
            'is_published' => $this->is_published,
            'sort_order' => $this->sort_order,
            'author_name' => $this->author['name'] ?? '',
            'author_role' => $this->author['role'] ?? '',
            'author_initials' => $this->author['initials'] ?? '',
            'author_color' => $this->author['color'] ?? '#373461',
            'updated_at' => $this->updated_at?->diffForHumans(),
        ];
    }

    /**
     * Shapes one row into exactly what blog.tsx / document-templates.tsx
     * already expect for its type (see PageController::articleOverridesFor)
     * — camelCase keys and the id-as-string-for-guides quirk match the
     * original hand-written JSON these replaced, so the front-end needed
     * no changes when this model took over from page_sections for these
     * three keys.
     */
    public function toPublicArray(): array
    {
        $shared = [
            'id' => $this->type === self::TYPE_GUIDE ? "g{$this->id}" : $this->id,
            'title' => $this->title,
            'category' => $this->category,
            'photo' => $this->photo,
            'tags' => $this->tags ?? [],
            'body' => $this->body ?? [],
            'readTime' => $this->read_time,
        ];

        return match ($this->type) {
            self::TYPE_GUIDE => array_merge($shared, [
                'icon' => $this->icon,
                'color' => $this->color,
                'description' => $this->excerpt,
                'chapters' => $this->chapters,
            ]),
            self::TYPE_BLOG_ARTICLE, self::TYPE_DOCUMENT_TEMPLATE => array_merge($shared, [
                'featured' => $this->featured,
                'excerpt' => $this->excerpt,
                'author' => $this->author,
                'date' => $this->published_at?->format('j F Y'),
                'views' => $this->views,
            ]),
            default => $shared,
        };
    }
}
