<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Hash;

class BuatPanitia extends Command
{
    protected $signature = 'panitia:buat {email} {nama}';

    protected $description = 'Membuat akun panitia lokal';

    public function handle(): int
    {
        $email = mb_strtolower(trim((string) $this->argument('email')));
        $nama = trim((string) $this->argument('nama'));

        if (User::where('email', $email)->exists()) {
            $this->error('Email sudah digunakan.');

            return self::FAILURE;
        }

        $password = (string) $this->secret('Masukkan password panitia');
        $confirmation = (string) $this->secret('Ulangi password');

        if ($password === '' || strlen($password) < 8 || $password !== $confirmation) {
            $this->error('Password minimal 8 karakter dan harus sama.');

            return self::FAILURE;
        }

        User::create([
            'name' => $nama,
            'email' => $email,
            'password' => Hash::make($password),
            'role' => User::ROLE_PANITIA,
        ]);

        $this->info('Akun panitia berhasil dibuat.');

        return self::SUCCESS;
    }
}
