@extends('layouts.app')

@section('body')
@php
  $profileRoute = $authUser
    ? ($authUser->hasPanitiaAccess() ? route('panitia.profile') : route('participant.profile'))
    : route('login');
@endphp
<header class="pnav landing-pnav">
  <div class="wrap">
    @if ($authUser)
      <div class="notification-popover" data-notification-popover>
        <button type="button" class="landing-icon" aria-label="Notifikasi" aria-expanded="false" data-notification-toggle>
          <x-icon name="bell" />
          @if ($unreadCount)<span class="pip"></span>@endif
        </button>
        <div class="notification-sheet" data-notification-sheet hidden>
          <div class="notification-sheet-head">
            <h2>Notifikasi</h2>
            @if ($authUser->hasPanitiaAccess())
              <a href="{{ route('panitia.notifications') }}">Lihat semua</a>
            @else
              <a href="{{ route('participant.notifications') }}">Lihat semua</a>
            @endif
          </div>
          @forelse ($publicNotifications as $notification)
            <article>
              <p>{{ $notification->pesan }}</p>
              <small>{{ $notification->created_at->diffForHumans() }}</small>
            </article>
          @empty
            <p class="muted">Belum ada notifikasi.</p>
          @endforelse
          @if ($publicNotifications->isNotEmpty() && ! $authUser->hasPanitiaAccess())
              <form method="post" action="{{ route('participant.notifications.read') }}">
              @csrf
              <button type="submit" class="notification-read">Tandai semua dibaca</button>
            </form>
          @endif
        </div>
      </div>
    @else
    <span aria-hidden="true"></span>
    @endif
    <x-logo class="landing-brand" />
    <div class="landing-header-actions">
      <details class="landing-menu">
        <summary aria-label="Buka menu"><x-icon name="menu" /></summary>
        <div class="landing-menu-sheet">
          <a href="{{ route('home') }}">Beranda</a>
          <a href="{{ route('gallery.index') }}">Galeri Karya</a>
          <a href="{{ route('announcements.index') }}">Pengumuman</a>
          <a href="{{ route('winners.index') }}">Pemenang</a>
        </div>
      </details>
      <a href="{{ $profileRoute }}" class="landing-icon" aria-label="Profil">
        <x-icon name="user" />
      </a>
    </div>
  </div>
</header>

<x-flash />

<main>
  @yield('content')
</main>

<footer class="pf">
  <div class="wrap">
    <div class="pf-grid">
      <div>
        <x-logo />
        <p style="margin-top:12px;font-size:14px">Platform kreativitas warga untuk perlombaan, pengumpulan karya digital, dan penilaian di lingkungan RT/RW.</p>
      </div>
      <div><h4>Jelajahi</h4><ul><li><a href="{{ route('gallery.index') }}">Galeri Karya</a></li><li><a href="{{ route('winners.index') }}">Pemenang</a></li><li><a href="{{ route('announcements.index') }}">Pengumuman</a></li></ul></div>
      <div><h4>Akun</h4><ul>
        @if ($authUser)
          <li><a href="{{ $authUser->hasPanitiaAccess() ? route('panitia.dashboard') : route('beranda') }}">Dashboard</a></li>
        @else
          <li><a href="{{ route('login') }}">Masuk</a></li><li><a href="{{ route('signup') }}">Daftar</a></li>
        @endif
      </ul></div>
    </div>
    <p class="copy">© {{ date('Y') }} KreasiWarga. Dibuat untuk warga, oleh warga.</p>
  </div>
</footer>
@endsection
