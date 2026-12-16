<?php

namespace App\Support;

use Carbon\CarbonImmutable;

class LombaStatus
{
    private const WIB = 'Asia/Jakarta';

    public static function resolve(array $lomba): array
    {
        $now = now();
        $batasPendaftaran = CarbonImmutable::parse($lomba['batas_pendaftaran'], self::WIB);

        if ($lomba['buka_pendaftaran'] !== null) {
            $bukaPendaftaran = CarbonImmutable::parse($lomba['buka_pendaftaran'], self::WIB);

            if ($now->lt($bukaPendaftaran)) {
                return [
                    'status' => 'Segera dibuka',
                    'status_class' => 'b-soon',
                    'date_label' => 'Buka '.self::formatDate($bukaPendaftaran),
                    'show_scope' => true,
                    'is_open' => false,
                ];
            }
        }

        if ($now->lte($batasPendaftaran)) {
            return [
                'status' => 'Pendaftaran dibuka',
                'status_class' => 'b-open',
                'date_label' => 'Tutup '.self::formatDate($batasPendaftaran),
                'show_scope' => false,
                'is_open' => true,
            ];
        }

        return [
            'status' => 'Pendaftaran ditutup',
            'status_class' => 'b-closed',
            'date_label' => 'Ditutup '.self::formatDate($batasPendaftaran),
            'show_scope' => false,
            'is_open' => false,
        ];
    }

    private static function formatDate(CarbonImmutable $date): string
    {
        return $date->locale('id')->translatedFormat('j M Y');
    }
}
