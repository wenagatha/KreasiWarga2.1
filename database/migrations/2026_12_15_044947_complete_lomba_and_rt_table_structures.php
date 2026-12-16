
    <?php

    use Illuminate\Database\Migrations\Migration;
    use Illuminate\Database\Schema\Blueprint;
    use Illuminate\Support\Facades\Schema;

    return new class extends Migration
    {
        public function up(): void
        {
            // Master data RT
            Schema::table('rts', function (Blueprint $table) {
                $table->string('nama', 100)->default('');
                $table->string('kode', 20)->default('')->unique();
                $table->boolean('aktif')->default(true);
            });

            // Data lomba
            Schema::table('lombas', function (Blueprint $table) {
                $table->string('slug')->unique();
                $table->string('nama', 200)->default('');
                $table->string('tagline')->nullable();
                $table->text('deskripsi')->nullable();
                $table->string('kategori', 100)->nullable();
                $table->string('gambar')->nullable();
                $table->dateTime('buka_pendaftaran')->nullable();
                $table->dateTime('batas_pendaftaran')->nullable();
                $table->string('cakupan', 20)->default('semua');
                $table->text('ketentuan')->nullable();
                $table->string('status', 30)->default('aktif');
                $table->foreignId('dibuat_oleh')
                    ->nullable()
                    ->constrained('users')
                    ->nullOnDelete();
            });

            // Relasi lomba dengan RT
            Schema::table('lomba_rt', function (Blueprint $table) {
                $table->foreignId('lomba_id')
                    ->constrained('lombas')
                    ->cascadeOnDelete();

                $table->foreignId('rt_id')
                    ->constrained('rts')
                    ->cascadeOnDelete();

                $table->unique(['lomba_id', 'rt_id']);
            });

            // Hubungan pengguna dengan RT
            Schema::table('users', function (Blueprint $table) {
                $table->foreignId('rt_id')
                    ->nullable()
                    ->constrained('rts')
                    ->nullOnDelete();
            });

            // Hubungan karya dengan lomba
            Schema::table('karya', function (Blueprint $table) {
                $table->foreignId('lomba_id')
                    ->nullable()
                    ->constrained('lombas')
                    ->nullOnDelete();
            });
        }

        public function down(): void
        {
            Schema::table('karya', function (Blueprint $table) {
                $table->dropConstrainedForeignId('lomba_id');
            });

            Schema::table('users', function (Blueprint $table) {
                $table->dropConstrainedForeignId('rt_id');
            });

            Schema::table('lomba_rt', function (Blueprint $table) {
                $table->dropUnique(['lomba_id', 'rt_id']);
                $table->dropConstrainedForeignId('rt_id');
                $table->dropConstrainedForeignId('lomba_id');
            });

            Schema::table('lombas', function (Blueprint $table) {
                $table->dropConstrainedForeignId('dibuat_oleh');
                $table->dropUnique(['slug']);
                $table->dropColumn([
                    'slug',
                    'nama',
                    'tagline',
                    'deskripsi',
                    'kategori',
                    'gambar',
                    'buka_pendaftaran',
                    'batas_pendaftaran',
                    'cakupan',
                    'ketentuan',
                    'status',
                ]);
            });

            Schema::table('rts', function (Blueprint $table) {
                $table->dropUnique(['kode']);
                $table->dropColumn(['nama', 'kode', 'aktif']);
            });
        }
    };
