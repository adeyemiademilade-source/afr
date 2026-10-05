<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One entry in the working log kept against a case — an advisor's own,
 * written from AdvisorCaseController::addNote(), or admin's, written from
 * Admin\EngagementController::addNote() (see
 * 2026_09_29_010000_add_created_by_user_id_to_case_notes_table — not every
 * admin account has an advisors row, so an admin-authored note is tagged
 * via created_by_user_id instead of created_by; exactly one of the two is
 * set on any given row). Shown on both the advisor's case-detail page and
 * admin's engagement-detail page.
 */
class CaseNote extends Model
{
    protected $fillable = [
        'engagement_id',
        'created_by',
        'created_by_user_id',
        'content',
    ];

    protected $appends = ['author_name'];

    public function engagement(): BelongsTo
    {
        return $this->belongsTo(Engagement::class);
    }

    public function author(): BelongsTo
    {
        return $this->belongsTo(Advisor::class, 'created_by');
    }

    public function authoredByUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by_user_id');
    }

    /**
     * Display name regardless of which side wrote it. Callers should
     * eager-load author.user and authoredByUser to avoid N+1s here.
     */
    protected function authorName(): Attribute
    {
        return Attribute::make(
            get: fn () => $this->author?->user?->name ?? $this->authoredByUser?->name ?? 'Unknown',
        );
    }
}
