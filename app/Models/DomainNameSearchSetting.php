<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class DomainNameSearchSetting extends Model
{
    protected $fillable = ['driver'];

    /**
     * Returns the single settings row, creating it with the .env default
     * if it's somehow missing (e.g. a fresh install where the seeded row
     * from the migration got wiped by a db:wipe/fresh without re-seeding).
     */
    public static function current(): self
    {
        return static::query()->firstOrCreate([], [
            'driver' => config('services.domain_name_search.driver', 'both'),
        ]);
    }
}
