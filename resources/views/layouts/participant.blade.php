@extends('layouts.app')

@section('body')
@php
    $initials = collect(preg_split('/\s+/', trim($authUser->name)))->filter()->take(2)->map(fn ($w) => mb_strtoupper(mb_substr($w, 0, 1)))->implode('');
@endphp
<div class="app">
  <aside class="side" aria-label="Menu peserta">
    <x-logo />
    <nav>
      <p class="grp">Menu peserta</p>
      <ul>
        <li><a href="{{ route('beranda') }}" @if (request()->routeIs('beranda')) aria-current="page" @endif><x-icon name="flag" />Kompetisi pilihan</a></li>
        <li><a href="{{ route('announcements.index') }}" @if (request()->routeIs('announcements.index')) aria-current="page" @endif><x-icon name="star" />Pengumuman</a></li>
        @if (request()->routeIs('lomba.register'))
          <li class="subnav-item"><a href="{{ route('lomba.register', request()->route('competition')) }}" aria-current="page"><x-icon name="file" />Form Pendaftaran</a></li>
        @endif
        <li><a href="{{ route('participant.profile') }}" @if (request()->routeIs('participant.profile*')) aria-current="page" @endif><x-icon name="user" />Edit Profil</a></li>
        <li><a href="{{ route('participant.history') }}" @if (request()->routeIs('participant.history')) aria-current="page" @endif><x-icon name="folder" />Riwayat</a></li>
      </ul>
    </nav>
    <div class="side-foot">
      <button type="button" class="btn btn-danger side-foot-btn"
              onclick="this.closest('.side-foot').querySelector('dialog').showModal()">
        Keluar <x-icon name="logout" />
      </button>

      <dialog class="confirm-dialog" aria-labelledby="logout-title" aria-describedby="logout-desc"
              onclick="if (event.target === this) this.close()">
        <form method="post" action="{{ route('logout') }}">
          @csrf
          <div class="confirm-body">
            <h2 id="logout-title">Keluar dari akun?</h2>
            <p id="logout-desc">Apakah Anda yakin ingin keluar?</p>
            <div class="confirm-actions">
              <button type="button" class="btn btn-secondary" onclick="this.closest('dialog').close()">Batal</button>
              <button type="submit" class="btn confirm-yes">Ya, keluar</button>
            </div>
          </div>
        </form>
      </dialog>
  </aside>

  <div style="min-width:0">
    <header class="topbar topbar-end">
      <div class="right">
        @if ($showNotificationPopover ?? false)
          <div class="notification-popover" data-notification-popover>
            <button type="button" class="iconbtn" aria-label="Notifikasi" aria-expanded="false" data-notification-toggle>
              <x-icon name="bell" />
              @if ($unreadCount)<span class="pip"></span>@endif
            </button>
            <div class="notification-sheet" data-notification-sheet hidden>
              <div class="notification-sheet-head">
                <h2>Notifikasi</h2>
                <a href="{{ route('participant.notifications') }}">Lihat semua</a>
              </div>
              @forelse ($notifications as $notification)
                <article class="{{ $notification->dibaca ? '' : 'is-unread' }}">
                  <p>{{ $notification->pesan }}</p>
                  <small>{{ $notification->created_at->diffForHumans() }}</small>
                </article>
              @empty
                <p class="muted">Belum ada notifikasi.</p>
              @endforelse
              @if ($notifications->isNotEmpty())
                <form method="post" action="{{ route('participant.notifications.read') }}">
                  @csrf
                  <button type="submit" class="notification-read">Tandai semua dibaca</button>
                </form>
              @endif
            </div>
          </div>
        @endif
        <a class="avatar" href="{{ route('participant.profile') }}" aria-label="Profil {{ $authUser->name }}">
          @if ($authUser->foto_profil)
            <img src="{{ route('profil.foto', $authUser) }}" width="40" height="40" alt="Foto profil {{ $authUser->name }}" loading="lazy">
          @else
            {{ $initials }}
          @endif
        </a>
        <div class="who"><b>{{ $authUser->name }}</b>{{ $authUser->email }}</div>
      </div>
    </header>

    <main class="main">
      <x-flash in-app />
      @yield('content')
    </main>
  </div>
</div>
@endsection
