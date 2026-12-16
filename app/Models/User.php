<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

class User extends Authenticatable
{
    use HasFactory, Notifiable;

    public const ROLE_PESERTA = 'peserta';

    public const ROLE_PANITIA = 'panitia';

    public const ROLE_RW = 'rw';

    protected $fillable = [
        'name',
        'email',
        'password',
        'role',
        'foto_profil',
        'rt_id',
        'aktif',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'aktif' => 'boolean',
        ];
    }

    public function isPeserta(): bool
    {
        return $this->role === self::ROLE_PESERTA;
    }

    public function isPanitia(): bool
    {
        return $this->role === self::ROLE_PANITIA;
    }

    public function isRw(): bool
    {
        return $this->role === self::ROLE_RW;
    }

    public function hasPanitiaAccess(): bool
    {
        return $this->aktif && ($this->isPanitia() || $this->isRw());
    }

    public function karya(): HasMany
    {
        return $this->hasMany(Karya::class);
    }

    public function rt(): BelongsTo
    {
        return $this->belongsTo(Rt::class);
    }

    public function lombaDibuat(): HasMany
    {
        return $this->hasMany(Lomba::class, 'dibuat_oleh');
    }

    public function notifikasi(): HasMany
    {
        return $this->hasMany(Notifikasi::class);
    }

    public function riwayat(): HasMany
    {
        return $this->hasMany(Riwayat::class);
    }
}
