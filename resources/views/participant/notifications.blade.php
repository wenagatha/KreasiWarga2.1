@extends('layouts.participant')

@section('title', 'Notifikasi')

@section('content')
<x-page-header eyebrow="Peserta" title="Notifikasi" text="Pembaruan dari panitia." />
<section class="notification-page">
  <div class="notification-page-heading">
    <div>
      <h2>Aktivitas Terbaru</h2>
      <p>Pembaruan terbaru untuk akun dan karya Anda.</p>
    </div>
    <span class="notification-total">{{ $notifications->total() }} notifikasi</span>
  </div>
  @if ($notifications->isNotEmpty())
    <form method="post" action="{{ route('participant.notifications.read') }}" class="notification-mark-all">
      @csrf
      <x-button type="submit" small>Tandai semua dibaca</x-button>
    </form>
  @endif
  <div class="notification-feed">
    @forelse ($notifications as $notification)
      <article class="notification-card {{ $notification->dibaca ? '' : 'is-unread' }}">
        <div class="notification-icon"><x-icon name="bell" /></div>
        <div class="notification-content">
          <div class="notification-card-top">
            <strong>{{ $notification->dibaca ? 'Notifikasi' : 'Belum dibaca' }}</strong>
            <time>{{ $notification->created_at?->diffForHumans() ?? '-' }}</time>
          </div>
          <p>{{ $notification->pesan }}</p>
          <span class="notification-date">{{ $notification->created_at?->translatedFormat('d M Y, H:i') ?? '-' }}</span>
        </div>
      </article>
    @empty
      <div class="notification-empty">
        <div class="notification-empty-icon"><x-icon name="bell" /></div>
        <h3>Belum ada notifikasi</h3>
        <p>Pembaruan dari panitia akan muncul di sini.</p>
      </div>
    @endforelse
  </div>
</section>
{{ $notifications->links('partials.pagination') }}
@endsection
