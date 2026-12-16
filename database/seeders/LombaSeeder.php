<?php

namespace Database\Seeders;

use App\Models\Lomba;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class LombaSeeder extends Seeder
{
    public function run(): void
    {
        DB::transaction(function () {
            $lombas = [
                [
                    'slug' => 'lingkunganku-bersih-wargaku-sehat',
                    'nama' => 'Lingkunganku Bersih, Wargaku Sehat',
                    'tagline' => 'Ajak tetangga peduli kebersihan lewat poster yang mudah diingat.',
                    'deskripsi' => 'Rancang poster yang mengajak warga menjaga kebersihan lingkungan: buang sampah pada tempatnya, kerja bakti rutin, dan merawat selokan.',
                    'kategori' => 'Poster digital',
                    'gambar' => 'images/kreasiwarga/poster-1.jpg',
                    'buka_pendaftaran' => null,
                    'batas_pendaftaran' => '2026-12-20 23:59:00',
                    'cakupan' => 'semua',
                    'ketentuan' => [
                        'Peserta adalah warga RT/RW.',
                        'Satu peserta mengirim satu poster.',
                        'Format file JPG, JPEG, atau PNG dengan ukuran maksimal 10 MB.',
                        'Karya harus orisinal buatan sendiri.',
                    ],
                    'status' => 'aktif',
                ],
                [
                    'slug' => 'semangat-gotong-royong-rw-05',
                    'nama' => 'Semangat Gotong Royong RW 05',
                    'tagline' => 'Rayakan kebersihan warga dalam satu karya visual yang hangat.',
                    'deskripsi' => 'Rancang poster yang mengajak warga RW 05 berpartisipasi dalam gotong royong, menjaga kebersihan, dan membangun lingkungan yang nyaman untuk semua.',
                    'kategori' => 'Poster cetak',
                    'gambar' => 'images/kreasiwarga/poster-2.jpg',
                    'buka_pendaftaran' => null,
                    'batas_pendaftaran' => '2026-12-28 23:59:00',
                    'cakupan' => 'rt',
                    'ketentuan' => [],
                    'status' => 'aktif',
                ],
                [
                    'slug' => 'pesta-rakyat-hari-jadi-kampung',
                    'nama' => 'Pesta Rakyat & Hari Jadi Kampung',
                    'tagline' => 'Rancang poster acara tahunan untuk dipasang di seluruh kampung.',
                    'deskripsi' => 'Rancang poster acara tahunan yang menampilkan semangat kebersamaan warga, suasana perayaan, serta ajakan untuk hadir dan berpartisipasi.',
                    'kategori' => 'Poster digital',
                    'gambar' => 'images/kreasiwarga/poster-3.jpg',
                    'buka_pendaftaran' => '2027-01-05 00:00:00',
                    'batas_pendaftaran' => '2027-01-20 23:59:00',
                    'cakupan' => 'semua',
                    'ketentuan' => [],
                    'status' => 'aktif',
                ],
            ];

            foreach ($lombas as $data) {
                $lomba = Lomba::updateOrCreate(
                    ['slug' => $data['slug']],
                    [
                        ...$data,
                        'ketentuan' => json_encode($data['ketentuan']),
                        'dibuat_oleh' => 4,
                    ]
                );

                // Hubungkan 8 karya tester ke lomba pertama.
                if ($data['slug'] === 'lingkunganku-bersih-wargaku-sehat') {
                    DB::table('karya')
                        ->whereNull('lomba_id')
                        ->update(['lomba_id' => $lomba->id]);
                }
            }
        });
    }
}
    