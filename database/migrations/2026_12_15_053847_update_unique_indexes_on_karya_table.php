
<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        if (DB::getDriverName() === 'sqlite') {
            DB::statement('DROP INDEX IF EXISTS karya_user_id_unique');
            DB::statement('DROP INDEX IF EXISTS karya_peringkat_unique');
        } else {
            DB::statement('ALTER TABLE karya DROP CONSTRAINT IF EXISTS karya_user_id_unique');
            DB::statement('ALTER TABLE karya DROP CONSTRAINT IF EXISTS karya_peringkat_unique');
        }

        // Satu peserta hanya boleh memiliki satu karya
        // dalam lomba yang sama.
        DB::statement(
            'CREATE UNIQUE INDEX karya_user_id_lomba_id_unique
             ON karya (user_id, lomba_id)'
        );

        // Peringkat hanya harus unik dalam lomba yang sama.
        DB::statement(
            'CREATE UNIQUE INDEX karya_lomba_id_peringkat_unique
             ON karya (lomba_id, peringkat)'
        );
    }

    public function down(): void
    {
        // Kembalikan indeks gabungan.
        DB::statement('DROP INDEX IF EXISTS karya_user_id_lomba_id_unique');
        DB::statement('DROP INDEX IF EXISTS karya_lomba_id_peringkat_unique');

        // Pulihkan aturan unik lama.
        DB::statement(
            'CREATE UNIQUE INDEX karya_user_id_unique
             ON karya (user_id)'
        );

        DB::statement(
            'CREATE UNIQUE INDEX karya_peringkat_unique
             ON karya (peringkat)'
        );
    }
};
