@extends('layouts.participant')

@section('title', 'Pendaftaran lomba')

@section('content')
<x-page-header eyebrow="Pendaftaran lomba" title="{{ $lomba['nama'] }}" text="{{ $lomba['tagline'] }}" />
<section class="panel"><div class="panel-b">
  @if ($work && $work->status !== 'menunggu')
    <h2>{{ $work->judul }}</h2><p>{{ $work->deskripsi }}</p><x-status-badge :status="$work->status" />
    @if ($work->catatan_panitia)<p><b>Catatan:</b> {{ $work->catatan_panitia }}</p>@endif
    <p class="muted">Karya hanya dapat diganti saat status Menunggu.</p>
  @else
    <form method="post" action="{{ route('karya.upload.submit') }}" enctype="multipart/form-data" class="form-stack">
      @csrf
      @if ($lombaId)
        <input type="hidden" name="lomba_id" value="{{ old('lomba_id', $lombaId) }}">
      @endif
      <x-field name="nama_peserta" label="Nama peserta" required value="{{ $work->nama_peserta ?? $authUser->name }}" />
      <x-field name="judul" label="Judul" required value="{{ $work->judul ?? '' }}" />
      <x-field name="deskripsi" type="textarea" label="Deskripsi" required rows="4" value="{{ $work->deskripsi ?? '' }}" />
      <x-field name="poster" type="file" label="File poster (JPG/JPEG/PNG, maks 10 MB)" required accept=".jpg,.jpeg,.png" />
      <x-button type="submit">Kirim karya <x-icon name="arrow" /></x-button>
    </form>
  @endif
</div></section>
@endsection
