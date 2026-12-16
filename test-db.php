<?php

$host = 'aws-1-ap-southeast-2.pooler.supabase.com';
$port = '5432';
$db = 'postgres';
$user = 'postgres.kwzsviecxhkchhrhllsu';

$password = getenv('DB_PASSWORD');

if (! $password) {
    exit("Password DB_PASSWORD tidak ditemukan.\n");
}

try {
    $pdo = new PDO(
        "pgsql:host=$host;port=$port;dbname=$db;sslmode=require",
        $user,
        $password,
        [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]
    );

    echo "KONEKSI BERHASIL\n";
} catch (PDOException $e) {
    echo 'KONEKSI GAGAL: '.$e->getMessage()."\n";
}
