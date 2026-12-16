@extends('layouts.auth')

@section('title', 'Masuk')

@section('content')
<h1>Masuk ke KreasiWarga</h1>
<p class="muted">Satu form untuk peserta dan panitia.</p>
<form method="post" action="{{ route('login.submit') }}" class="form-stack">
  @csrf
  <input type="hidden" name="next" value="{{ old('next', $next) }}">
  <x-field name="email" type="email" label="Email" required autocomplete="email" />
  <x-field name="password" type="password" label="Kata sandi" required autocomplete="current-password" />
  <x-button type="submit" class="btn-block">Masuk <x-icon name="arrow" /></x-button>
</form>
<p class="auth-switch">Belum punya akun? <a href="{{ route('signup') }}">Daftar sebagai peserta</a></p>
@endsection
