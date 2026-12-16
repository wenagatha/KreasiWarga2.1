<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->boolean('aktif')->default(true);
        });

        DB::table('users')
            ->where('email', 'panitia@example.com')
            ->where('role', 'panitia')
            ->update(['role' => 'rw']);
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        DB::table('users')
            ->where('email', 'panitia@example.com')
            ->where('role', 'rw')
            ->update(['role' => 'panitia']);

        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('aktif');
        });
    }
};
