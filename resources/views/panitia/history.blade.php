@extends('layouts.panitia')

@section('title', 'Riwayat Aktivitas')

@section('content')
<x-page-header
    eyebrow="Panitia"
    title="Riwayat Aktivitas"
    text="Pantau seluruh aktivitas yang terjadi di aplikasi KreasiWarga."
/>

<section class="history-page">
    <div class="history-heading">
        <div>
            <h2>Aktivitas Terbaru</h2>
            <p>Catatan aktivitas pengguna dan panitia.</p>
        </div>

        <span class="history-count">
            {{ $history->total() }} aktivitas
        </span>
    </div>

    <div class="history-list">
        @forelse ($history as $item)
            <article class="history-card">
                <div class="history-timeline">
                    <div class="history-icon">
                        @if ($item->aksi === 'login')
                            <x-icon name="user" />
                        @elseif (str_contains($item->aksi, 'status'))
                            <x-icon name="clipboard-check" />
                        @elseif (str_contains($item->aksi, 'kandidat') || str_contains($item->aksi, 'pemenang'))
                            <x-icon name="trophy" />
                        @else
                            <x-icon name="activity" />
                        @endif
                    </div>
                </div>

                <div class="history-content">
                    <div class="history-card-top">
                        <strong>{{ $item->user?->name ?? 'Pengguna tidak diketahui' }}</strong>

                        <time>
                            {{ $item->created_at?->diffForHumans() ?? '-' }}
                        </time>
                    </div>

                    <span class="history-action">
                        {{ str_replace('_', ' ', ucfirst($item->aksi)) }}
                    </span>

                    <p>{{ $item->keterangan ?: 'Tidak ada keterangan tambahan.' }}</p>

                    <small>
                        {{ $item->created_at?->translatedFormat('d M Y, H:i') ?? '-' }}
                    </small>
                </div>
            </article>
        @empty
            <div class="history-empty">
                <x-icon name="clock" />
                <h3>Belum ada riwayat aktivitas</h3>
                <p>Aktivitas pengguna akan tercatat dan muncul di halaman ini.</p>
            </div>
        @endforelse
    </div>
</section>

{{ $history->links('partials.pagination') }}
@endsection
