<?php

namespace App\Support;

use App\Models\Riwayat;
use App\Models\User;

class ActivityLog
{
    public static function record(User $user, string $aksi, string $keterangan): Riwayat
    {
        return $user->riwayat()->create([
            'aksi' => $aksi,
            'keterangan' => $keterangan,
        ]);
    }
}
