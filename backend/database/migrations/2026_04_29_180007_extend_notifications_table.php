<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('notifications', function (Blueprint $table) {
            $table->json('metadata')->nullable()->after('message');
        });

        // Convert the type enum to a plain string so we can add new values
        // (auto_approval, package_completion, etc.) without rebuilding the column.
        Schema::table('notifications', function (Blueprint $table) {
            $table->string('type')->change();
        });
    }

    public function down(): void
    {
        Schema::table('notifications', function (Blueprint $table) {
            $table->dropColumn('metadata');
        });
    }
};
