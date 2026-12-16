@extends('layouts.panitia')

@section('title', 'Notifikasi')

@section('content')
<x-page-header
    eyebrow="Panitia"
    title="Notifikasi"
    text="Pantau pembaruan aktivitas dan status karya seluruh peserta."
/>

<section class="notification-page">
    <div class="notification-page-heading">
        <div>
            <h2>Aktivitas Terbaru</h2>
            <p>Informasi terbaru dari aktivitas peserta.</p>
        </div>
        <span class="notification-total">
            {{ $notifications->total() }} notifikasi
        </span>
    </div>

    <div class="notification-feed">
        @forelse ($notifications as $notification)
            <article class="notification-card">
                <div class="notification-icon">
                    <svg viewBox="0 0 24 24" fill="none"
                         stroke="currentColor" stroke-width="1.8"
                         stroke-linecap="round" stroke-linejoin="round"
                         aria-hidden="true">
                        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/>
                        <path d="M10 21h4"/>
                    </svg>
                </div>

                <div class="notification-content">
                    <div class="notification-card-top">
                        <strong>
                            {{ $notification->user?->name ?? 'Peserta tidak diketahui' }}
                        </strong>
                        <time>
                            {{ $notification->created_at?->diffForHumans() ?? 'Waktu tidak tersedia' }}
                        </time>
                    </div>

                    <p>{{ $notification->pesan }}</p>

                    <span class="notification-date">
                        {{ $notification->created_at?->translatedFormat('d M Y, H:i') ?? '-' }}
                    </span>
                </div>
            </article>
        @empty
            <div class="notification-empty">
                <div class="notification-empty-icon">
                    <svg viewBox="0 0 24 24" fill="none"
                         stroke="currentColor" stroke-width="1.7"
                         stroke-linecap="round" stroke-linejoin="round">
                        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/>
                        <path d="M10 21h4"/>
                    </svg>
                </div>
                <h3>Belum ada notifikasi</h3>
                <p>Notifikasi aktivitas peserta akan muncul di sini.</p>
            </div>
        @endforelse
    </div>
</section>

{{ $notifications->links('partials.pagination') }}
@endsection
