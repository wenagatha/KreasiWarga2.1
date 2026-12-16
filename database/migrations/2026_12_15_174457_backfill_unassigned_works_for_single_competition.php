<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $competitionIds = DB::table('lombas')->limit(2)->pluck('id');

        if ($competitionIds->count() !== 1) {
            return;
        }

        DB::table('karya')
            ->whereNull('lomba_id')
            ->update(['lomba_id' => $competitionIds->first()]);
    }

    public function down(): void
    {
        // Keep historical work-to-competition assignments on rollback.
    }
};
