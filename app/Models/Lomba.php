<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;                      // BARU
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Lomba extends Model
{
    protected $table = 'lombas';

    protected $fillable = [
        'slug',
        'nama',
        'tagline',
        'deskripsi',
        'kategori',
        'gambar',
        'buka_pendaftaran',
        'batas_pendaftaran',
        'cakupan',
        'ketentuan',
        'status',
        'dibuat_oleh',
    ];

    protected function casts(): array
    {
        return [
            'buka_pendaftaran' => 'datetime',
            'batas_pendaftaran' => 'datetime',
            'ketentuan' => 'array',
            'dibuat_oleh' => 'integer',
        ];
    }

    public function pembuat(): BelongsTo
    {
        return $this->belongsTo(User::class, 'dibuat_oleh');
    }

    public function rts(): BelongsToMany
    {
        return $this->belongsToMany(
            Rt::class,
            'lomba_rt',
            'lomba_id',
            'rt_id'
        )->withTimestamps();
    }

    public function karya(): HasMany
    {
        return $this->hasMany(Karya::class, 'lomba_id');
    }

    // BARU: lomba yang tampil di publik (aktif dan pendaftarannya belum lewat)
    public function scopeTampil(Builder $query): Builder
    {
        return $query->where('status', 'aktif')
            ->where('batas_pendaftaran', '>=', now())
            ->orderBy('batas_pendaftaran');
    }

    // BARU: lomba untuk semua RT, atau yang menyertakan RT tertentu
    public function scopeUntukRt(Builder $query, ?int $rtId): Builder
    {
        return $query->where(function (Builder $q) use ($rtId): void {
            $q->where('cakupan', 'semua');

            if ($rtId) {
                $q->orWhereHas('rts', fn (Builder $r) => $r->where('rts.id', $rtId));
            }
        });
    }

    // BARU: satu properti untuk URL gambar, menangani file upload, URL, dan path biasa
    public function getCoverUrlAttribute(): ?string
    {
        if (! $this->gambar) {
            return null;
        }

        if (preg_match('#^cover/[a-f0-9]{32}\.(jpg|jpeg|png|webp)$#i', $this->gambar)) {
            return route('lomba.cover', $this);
        }

        if (preg_match('#^https?://#i', $this->gambar)) {
            return $this->gambar;
        }

        return asset($this->gambar);
    }

    // BARU: bentuk array yang sama dengan config('kreasiwarga.pilihan'),
    // supaya view dan LombaStatus::resolve() tidak perlu diubah
    public function toKompetisi(): array
    {
        $lingkup = $this->cakupan === 'rt'
            ? ($this->rts->map(fn ($rt) => $rt->nama ?: $rt->kode)->implode(', ') ?: 'RT tertentu')
            : 'Semua RT';

        return [
            'slug' => $this->slug,
            'nama' => $this->nama,
            'tagline' => $this->tagline ?? '',
            'deskripsi' => $this->deskripsi ?? '',
            'kategori' => $this->kategori ?? 'Poster digital',
            'gambar' => $this->cover_url ?? 'images/kreasiwarga/poster-1.jpg',
            'buka_pendaftaran' => $this->buka_pendaftaran?->format('Y-m-d H:i:s'),
            'batas_pendaftaran' => $this->batas_pendaftaran->format('Y-m-d H:i:s'),
            'lingkup' => $lingkup,
            'ketentuan' => $this->ketentuan ?? [],
        ];
    }
}
