@extends('layouts.panitia')

@section('title', 'Tinjau karya')

@section('content')
<x-page-header eyebrow="Panitia" title="{{ $work->judul }}" text="{{ $work->nama_peserta }}" />
<section class="karya-review">
  <div class="karya-review-poster">
    <img src="{{ route('karya.poster',$work) }}" width="768" height="1024" alt="Poster {{ $work->judul }}" loading="lazy">
  </div>
  <div class="karya-review-info">
    <div class="panel">
      <div class="panel-b">
        <div class="karya-review-heading">
          <span class="eyebrow">Detail karya</span>
          <x-status-badge :status="$work->status" />
        </div>
        <h2>{{ $work->judul }}</h2>
        <p>{{ $work->deskripsi }}</p>
      </div>
    {{-- Hasil Deteksi AI --}}
    <div class="panel">
      <div class="panel-b">
        <h3>Hasil Deteksi AI</h3>

        <p>
          Status Deteksi:
          <strong>{{ ucfirst($work->ai_status ?? 'menunggu') }}</strong>
        </p>

        <p>
          AI Confidence:
          <strong>
            @if ($work->ai_status === 'selesai' && $work->ai_skor !== null)
              {{ number_format($work->ai_skor * 100, 2) }}%
            @else
              Belum tersedia
            @endif
          </strong>
        </p>
      </div>
    </div>
    <div class="panel">
      <div class="panel-b">
        <form method="post" action="{{ route('panitia.karya.status',$work) }}" class="form-stack">
    </div>
    <div class="panel">
      <div class="panel-b">
        <form method="post" action="{{ route('panitia.karya.status',$work) }}" class="form-stack">
          @csrf
          <x-field name="status" type="select" label="Status" required><option value="">Pilih</option>@foreach ($statuses as $status)<option value="{{ $status }}" @selected(old('status',$work->status) === $status)>{{ $status }}</option>@endforeach</x-field>
          <x-field name="catatan_panitia" type="textarea" label="Catatan panitia" value="{{ old('catatan_panitia',$work->catatan_panitia) }}" />
          <x-button type="submit">Simpan status</x-button>
        </form>
      </div>
    </div>
  </div>
</section>
@endsection
