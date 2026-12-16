@props(['status' => null])
@php
    [$class, $label] = match ($status) {
        'diverifikasi' => ['b-ok', 'Diverifikasi'],
        'ditinjau' => ['b-review', 'Ditinjau'],
        'ditolak' => ['b-revisi', 'Ditolak'],
        default => ['b-draft', 'Menunggu'],
    };
@endphp
<span {{ $attributes->class(['badge', $class]) }}>{{ $label }}</span>
