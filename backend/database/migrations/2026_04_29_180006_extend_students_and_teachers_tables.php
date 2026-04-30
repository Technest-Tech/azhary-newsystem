<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('students', function (Blueprint $table) {
            $table->string('color', 7)->nullable()->after('photo');
            $table->softDeletes();
        });

        Schema::table('teachers', function (Blueprint $table) {
            $table->softDeletes();
        });
    }

    public function down(): void
    {
        Schema::table('students', function (Blueprint $table) {
            $table->dropColumn(['color', 'deleted_at']);
        });

        Schema::table('teachers', function (Blueprint $table) {
            $table->dropColumn('deleted_at');
        });
    }
};
