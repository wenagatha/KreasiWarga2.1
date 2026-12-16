@extends('layouts.app')

@section('body')
<div class="app">
  <aside class="side admin" aria-label="Menu {{ $authUser->isRw() ? 'pengurus RW' : 'panitia' }}">
    <x-logo :href="route('home')" />
    <nav>
      <p class="grp">{{ $authUser->isRw() ? 'Pengurus RW' : 'Panitia' }}</p>
      <ul>
        <li><a href="{{ route('panitia.dashboard') }}" @if (request()->routeIs('panitia.dashboard')) aria-current="page" @endif><x-icon name="dash" />Dashboard</a></li>
        <li>
        <a href="{{ route('panitia.lomba.index') }}" @if (request()->routeIs('panitia.lomba.*')) aria-current="page" @endif>
            <x-icon name="trophy" />
            Kelola Lomba
        </a>
        </li>
        <li><a href="{{ route('panitia.karya.index') }}" @if (request()->routeIs('panitia.karya.*')) aria-current="page" @endif><x-icon name="folder" />Karya Peserta</a></li>
        <li><a href="{{ route('panitia.detector.index') }}" @if (request()->routeIs('panitia.detector.*')) aria-current="page" @endif><x-icon name="eye" />AI Detector</a></li>
        <li><a href="{{ route('panitia.candidates.index') }}" @if (request()->routeIs('panitia.candidates.*')) aria-current="page" @endif><x-icon name="star" />Kandidat</a></li>
        <li><a href="{{ route('panitia.winners.index') }}" @if (request()->routeIs('panitia.winners.*')) aria-current="page" @endif><x-icon name="trophy" />Pemenang</a></li>
        <li><a href="{{ route('panitia.announcements.index') }}" @if (request()->routeIs('panitia.announcements.*')) aria-current="page" @endif><x-icon name="megaphone" />Pengumuman</a></li>
        <li><a href="{{ route('panitia.notifications') }}" @if (request()->routeIs('panitia.notifications')) aria-current="page" @endif><x-icon name="bell" />Notifikasi</a></li>
        <li><a href="{{ route('panitia.history') }}" @if (request()->routeIs('panitia.history')) aria-current="page" @endif><x-icon name="folder" />Riwayat</a></li>
        <li><a href="{{ route('panitia.profile') }}" @if (request()->routeIs('panitia.profile*')) aria-current="page" @endif><x-icon name="user" />Profil</a></li>
        @if ($authUser->isRw())
          <li><a href="{{ route('panitia.staff.index') }}" @if (request()->routeIs('panitia.staff.*')) aria-current="page" @endif><x-icon name="users" />Kelola Panitia</a></li>
        @endif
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
      </dialog>    <div class="side-foot">
    </div>
  </aside>  
  <div style="min-width:0">
    <main class="main"><x-flash in-app />@yield('content')</main>
  </div>
</div>
@endsection
