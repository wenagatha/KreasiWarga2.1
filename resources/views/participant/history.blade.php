@extends('layouts.participant')

@section('title', 'Riwayat')

@section('content')
<x-page-header eyebrow="Peserta" title="Riwayat aktivitas" text="Aktivitas akun dan karya." />
<section class="history-page">
  <div class="history-heading">
    <div>
      <h2>Aktivitas Terbaru</h2>
      <p>Catatan aktivitas akun dan karya Anda.</p>
    </div>
    <span class="history-count">{{ $history->total() }} aktivitas</span>
  </div>
  <div class="history-list">
    @forelse ($history as $item)
      <article class="history-card">
        <div class="history-timeline">
          <div class="history-icon"><x-icon name="folder" /></div>
        </div>
        <div class="history-content">
          <div class="history-card-top">
            <strong>{{ $user->name ?? 'Peserta' }}</strong>
            <time>{{ $item->created_at?->diffForHumans() ?? '-' }}</time>
          </div>
          <span class="history-action">{{ str_replace('_', ' ', ucfirst($item->aksi)) }}</span>
          <p>{{ $item->keterangan ?: 'Tidak ada keterangan tambahan.' }}</p>
          <small>{{ $item->created_at?->translatedFormat('d M Y, H:i') ?? '-' }}</small>
        </div>
      </article>
    @empty
      <div class="history-empty">
        <x-icon name="folder" />
        <h3>Belum ada riwayat aktivitas</h3>
        <p>Aktivitas akun dan karya Anda akan tercatat di sini.</p>
      </div>
    @endforelse
  </div>
</section>
{{ $history->links('partials.pagination') }}
@endsection
