<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class KreasiWargaLocalSeeder extends Seeder
{
    public function run(): void
    {
        if (! app()->environment('local')) {
            return;
        }

        $users = [
            ['panitia@example.com', 'Panitia KreasiWarga', User::ROLE_PANITIA],
            ['peserta1@example.com', 'Peserta Satu', User::ROLE_PESERTA],
            ['peserta2@example.com', 'Peserta Dua', User::ROLE_PESERTA],
        ];

        foreach ($users as [$email, $name, $role]) {
            User::updateOrCreate(
                ['email' => $email],
                [
                    'name' => $name,
                    'password' => Hash::make('password123'),
                    'role' => $role,
                ],
            );
        }
    }
}
