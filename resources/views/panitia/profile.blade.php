@extends('layouts.panitia')

@section('title', 'Profil panitia')

@section('content')
<x-page-header eyebrow="Panitia" title="Profil" text="Perbarui data akun." />
<section class="panel"><div class="panel-b">
  <form method="post" action="{{ route('panitia.profile.update') }}" enctype="multipart/form-data" class="form-stack">
    @csrf
    <x-field name="name" label="Nama" required value="{{ $user->name }}" />
    <x-field name="email" type="email" label="Email" required value="{{ $user->email }}" />
    <x-field name="foto" type="file" label="Foto profil" accept=".jpg,.jpeg,.png,.webp" />
    <x-button type="submit">Simpan profil</x-button>
  </form>
</div></section>
@endsection
