<?php

namespace App\Models;

use App\Enums\UserRole;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;

class Module extends Model
{
    protected $fillable = ['key', 'label', 'description', 'route_name', 'roles'];

    protected $casts = [
        'roles' => 'array',
    ];

    protected static function booted(): void
    {
        static::saved(fn () => Cache::forget('modules:all'));
        static::deleted(fn () => Cache::forget('modules:all'));
    }

    public function allowsRole(string $role): bool
    {
        // Admin is always implicitly allowed — see the migration comment.
        // Checking it here too means a stale/misconfigured roles array can
        // never lock admin out.
        return $role === UserRole::Admin->value || in_array($role, $this->roles ?? [], true);
    }

    /**
     * All modules, cached — this runs on every gated admin request via
     * EnsureModuleAccess, so it's worth not hitting the DB every time.
     * Cache is cleared automatically on any Module save/delete (see
     * booted() above), so edits via the admin UI take effect immediately.
     *
     * IMPORTANT: caches plain attribute arrays, NOT live Eloquent model
     * instances. Caching raw objects via PHP's native serialization is
     * fragile across code changes — a class/enum rename between when the
     * cache was written and when it's read can produce
     * `__PHP_Incomplete_Class` on unserialize (this happened for real
     * during the Advisor -> Vendor rename). Plain arrays of scalars/
     * strings always serialize/unserialize cleanly regardless of later
     * class changes, so this rehydrates real Module instances from
     * cached arrays via Model::hydrate() instead of caching the models
     * themselves.
     */
    public static function allCached(): Collection
    {
        $rows = Cache::rememberForever(
            'modules:all',
            fn () => static::all()->map->getAttributes()->all()
        );

        return static::hydrate($rows);
    }

    public static function accessibleTo(string $role): Collection
    {
        return static::allCached()->filter(fn (Module $module) => $module->allowsRole($role))->values();
    }
}