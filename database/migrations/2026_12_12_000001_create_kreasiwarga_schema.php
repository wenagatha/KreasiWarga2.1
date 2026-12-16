<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('role')->default('peserta')->index();
            $table->string('foto_profil')->nullable();
        });

        Schema::create('karya', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained('users')->cascadeOnDelete();
            $table->string('nama_peserta', 120);
            $table->string('judul', 200);
            $table->text('deskripsi');
            $table->string('file_poster');
            $table->string('status')->default('menunggu');
            $table->text('catatan_panitia')->nullable();
            $table->float('ai_skor')->nullable();
            $table->string('ai_jejak')->default('');
            $table->string('ai_status')->default('menunggu');
            $table->boolean('perlu_cek_ai')->default(false);
            $table->boolean('is_kandidat')->default(false);
            $table->tinyInteger('peringkat')->nullable()->unique();
            $table->timestamp('diumumkan_pada')->nullable();
            $table->timestamps();
        });

        Schema::create('notifikasi', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->text('pesan');
            $table->boolean('dibaca')->default(false);
            $table->timestamps();
        });

        Schema::create('riwayat', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('aksi', 80);
            $table->text('keterangan')->nullable();
            $table->timestamps();
        });

        Schema::create('pengumuman', function (Blueprint $table) {
            $table->id();
            $table->string('judul', 200);
            $table->text('isi');
            $table->string('kategori', 20)->default('umum');
            $table->boolean('disematkan')->default(false);
            $table->boolean('dipublikasi')->default(true);
            $table->string('penulis', 120)->default('');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('pengumuman');
        Schema::dropIfExists('riwayat');
        Schema::dropIfExists('notifikasi');
        Schema::dropIfExists('karya');

        Schema::table('users', function (Blueprint $table) {
            $table->dropIndex(['role']);
            $table->dropColumn(['role', 'foto_profil']);
        });
    }
};
