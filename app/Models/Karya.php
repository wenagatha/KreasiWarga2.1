<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Karya extends Model
{
    use HasFactory;

    protected $table = 'karya';

    public const STATUS_MENUNGGU = 'menunggu';

    public const STATUS_DITINJAU = 'ditinjau';

    public const STATUS_DIVERIFIKASI = 'diverifikasi';

    public const STATUS_DITOLAK = 'ditolak';

    public const STATUSES = [
        self::STATUS_MENUNGGU,
        self::STATUS_DITINJAU,
        self::STATUS_DIVERIFIKASI,
        self::STATUS_DITOLAK,
    ];

    protected $fillable = [
        'user_id',
        'lomba_id',
        'nama_peserta',
        'judul',
        'deskripsi',
        'file_poster',
        'status',
        'catatan_panitia',
        'ai_skor',
        'ai_jejak',
        'ai_status',
        'perlu_cek_ai',
        'is_kandidat',
        'peringkat',
        'diumumkan_pada',
    ];

    protected function casts(): array
    {
        return [
            'ai_skor' => 'float',
            'perlu_cek_ai' => 'boolean',
            'is_kandidat' => 'boolean',
            'peringkat' => 'integer',
            'diumumkan_pada' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
    
    public function lomba(): BelongsTo
    {
        return $this->belongsTo(Lomba::class);
    }

    public function isPemenang(): bool
    {
        return $this->peringkat !== null && $this->diumumkan_pada !== null;
    }
}
