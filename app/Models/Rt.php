<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

class Rt extends Model
{
    protected $table = 'rts';

    protected $fillable = [
        'nama',
        'kode',
        'aktif',
    ];

    protected function casts(): array
    {
        return [
            'aktif' => 'boolean',
        ];
    }

    public function users(): HasMany
    {
        return $this->hasMany(User::class);
    }

    public function lombas(): BelongsToMany
    {
        return $this->belongsToMany(
            Lomba::class,
            'lomba_rt',
            'rt_id',
            'lomba_id'
        )->withTimestamps();
    }
}
