<?php

namespace Database\Factories;

use App\Models\Karya;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Karya>
 */
class KaryaFactory extends Factory
{
    protected $model = Karya::class;

    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            'nama_peserta' => fake()->name(),
            'judul' => fake()->sentence(3),
            'deskripsi' => fake()->paragraph(),
            'file_poster' => fake()->uuid().'.png',
            'status' => Karya::STATUS_MENUNGGU,
            'ai_status' => 'menunggu',
        ];
    }
}
