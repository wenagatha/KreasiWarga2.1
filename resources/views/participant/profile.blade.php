@extends('layouts.participant')

@section('title', 'Profil')

@section('content')
@php
  $initials = collect(preg_split('/\s+/', trim($user->name)))->filter()->take(2)->map(fn ($w) => mb_strtoupper(mb_substr($w, 0, 1)))->implode('');
@endphp
<x-page-header eyebrow="Peserta" title="Profil" text="Perbarui nama, email, foto, dan kata sandi." />

<div class="prof">
  <aside class="panel prof-card" aria-label="Ringkasan akun">
    <div class="avatar lg">
      @if ($user->foto_profil)
        <img src="{{ route('profil.foto', $user) }}" width="96" height="96" alt="Foto profil {{ $user->name }}">
      @else
        {{ $initials }}
      @endif
    </div>
    <h2>{{ $user->name }}</h2>
    <p class="muted">{{ $user->email }}</p>
    <div class="mini">
      <div><strong>{{ $user->created_at?->translatedFormat('M Y') ?? '-' }}</strong>Bergabung</div>
      <div><strong>{{ $user->karya_count }}</strong>Karya</div>
    </div>
  </aside>

  <div style="display:flex;flex-direction:column;gap:24px;min-width:0">
    <form method="post" action="{{ route('participant.profile.update') }}" enctype="multipart/form-data" class="panel">
      @csrf
      <div class="panel-h"><h2>Data akun</h2></div>
      <div class="panel-b form-grid">
        <x-field name="name" label="Nama" required value="{{ $user->name }}" />
        <x-field name="email" type="email" label="Email" required value="{{ $user->email }}" />
        <x-field class="full" name="foto" type="file" label="Foto profil (JPG/PNG/WebP, maks 2 MB)" accept=".jpg,.jpeg,.png,.webp" />
      </div>
      <div class="panel-f">
        <x-button type="submit">Simpan profil</x-button>
      </div>
    </form>

    <form method="post" action="{{ route('participant.password') }}" class="panel">
      @csrf
      <div class="panel-h"><h2>Ubah kata sandi</h2></div>
      <div class="panel-b form-grid">
        <x-field class="full" name="password_lama" type="password" label="Kata sandi lama" required />
        <x-field name="password_baru" type="password" label="Kata sandi baru" required />
        <x-field name="password_baru_confirmation" type="password" label="Ulangi kata sandi baru" required />
      </div>
      <div class="panel-f">
        <x-button type="submit">Ubah kata sandi</x-button>
      </div>
    </form>
  </div>
</div>
@endsection