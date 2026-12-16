<?php

namespace Database\Factories;

use App\Models\Riwayat;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Riwayat>
 */
class RiwayatFactory extends Factory
{
    protected $model = Riwayat::class;

    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            'aksi' => 'login',
            'keterangan' => fake()->sentence(),
        ];
    }
}
