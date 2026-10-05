<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Extra profile details a user can fill in from Settings > Profile.
     * All nullable — App\Support\ProfileCompletion turns them into the
     * "profile X% complete" banner. `phone` already exists on users.
     */
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('username', 30)->nullable()->unique()->after('name');
            // Path on the public disk (avatars/...); the full URL is the
            // User::avatar accessor.
            $table->string('avatar_path')->nullable()->after('phone');
            $table->date('date_of_birth')->nullable()->after('avatar_path');
            $table->string('address')->nullable()->after('date_of_birth');
            $table->string('city')->nullable()->after('address');
            $table->string('state')->nullable()->after('city');
            $table->string('nationality', 100)->nullable()->after('state');
            $table->string('occupation', 150)->nullable()->after('nationality');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropUnique(['username']);
            $table->dropColumn([
                'username', 'avatar_path', 'date_of_birth', 'address',
                'city', 'state', 'nationality', 'occupation',
            ]);
        });
    }
};
