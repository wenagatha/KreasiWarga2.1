<?php

$lomba = [
    'slug' => 'lingkunganku-bersih-wargaku-sehat',
    'nama' => 'Lingkunganku Bersih, Wargaku Sehat',
    'tagline' => 'Ajak tetangga peduli kebersihan lewat poster yang mudah diingat.',
    'deskripsi' => 'Rancang poster yang mengajak warga menjaga kebersihan lingkungan: buang sampah pada tempatnya, kerja bakti rutin, dan merawat selokan.',
    'kategori' => 'Poster digital',
    'gambar' => 'images/kreasiwarga/poster-1.jpg',
    'buka_pendaftaran' => null,
    'lingkup' => 'Semua RT',
    'ketentuan' => [
        'Peserta adalah warga RT/RW.',
        'Satu peserta mengirim satu poster.',
        'Format file JPG, JPEG, atau PNG dengan ukuran maksimal 10 MB.',
        'Karya harus orisinal buatan sendiri.',
    ],
    'batas_pendaftaran' => '2026-12-20 23:59:00',
];

return [
    /*
     | Folder berkas unggahan (di luar direktori publik). Nilai bawaan disimpan
     | di storage aplikasi, sementara nama env lama (KEMENHAM_UPLOAD_PATH)
     | dipertahankan agar berkas lama tetap ditemukan.
     */
    'upload_path' => env('KREASIWARGA_UPLOAD_PATH', env('KEMENHAM_UPLOAD_PATH', storage_path('app/uploads'))),

    'lomba' => $lomba,

    'pilihan' => [
        $lomba,
        [
            'slug' => 'semangat-gotong-royong-rw-05',
            'nama' => 'Semangat Gotong Royong RW 05',
            'tagline' => 'Rayakan kebersihan warga dalam satu karya visual yang hangat.',
            'deskripsi' => 'Rancang poster yang mengajak warga RW 05 berpartisipasi dalam gotong royong, menjaga kebersihan, dan membangun lingkungan yang nyaman untuk semua.',
            'kategori' => 'Poster cetak',
            'gambar' => 'images/kreasiwarga/poster-2.jpg',
            'buka_pendaftaran' => null,
            'lingkup' => 'RW 05',
            'batas_pendaftaran' => '2026-12-28 23:59:00',
        ],
        [
            'slug' => 'pesta-rakyat-hari-jadi-kampung',
            'nama' => 'Pesta Rakyat & Hari Jadi Kampung',
            'tagline' => 'Rancang poster acara tahunan untuk dipasang di seluruh kampung.',
            'deskripsi' => 'Rancang poster acara tahunan yang menampilkan semangat kebersamaan warga, suasana perayaan, serta ajakan untuk hadir dan berpartisipasi.',
            'kategori' => 'Poster digital',
            'gambar' => 'images/kreasiwarga/poster-3.jpg',
            'buka_pendaftaran' => '2027-01-05 00:00:00',
            'lingkup' => 'Semua RT',
            'batas_pendaftaran' => '2027-01-20 23:59:00',
        ],
    ],

    'poster_formats' => ['jpg', 'jpeg', 'png'],
    'poster_max_kb' => 10240,
    'profile_formats' => ['jpg', 'jpeg', 'png', 'webp'],
    'profile_max_kb' => 2048,
];
