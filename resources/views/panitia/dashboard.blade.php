@extends('layouts.panitia')

@section('title', $authUser->isRw() ? 'Dashboard RW' : 'Dashboard panitia')

@section('content')
@php
  $statusLabels = [
    'menunggu' => 'Belum Ditinjau',
    'ditinjau' => 'Sedang Ditinjau',
    'diverifikasi' => 'Lolos',
    'ditolak' => 'Tidak Lolos',
  ];
  $reviewedCount = $statusCounts['diverifikasi'] + $statusCounts['ditolak'];
  $chartWidth = 640;
  $chartHeight = 150;
  $chartMax = max(1, $dailyUploads->max('count'));
  $chartDayCount = $dailyUploads->count();
  $chartPoints = $dailyUploads->values()->map(function (array $day, int $index) use ($chartWidth, $chartHeight, $chartMax, $chartDayCount): string {
    $x = $chartDayCount === 1 ? $chartWidth / 2 : $index * $chartWidth / ($chartDayCount - 1);
    $y = $chartHeight - ($day['count'] / $chartMax * $chartHeight);

    return round($x, 2).','.round($y, 2);
  })->implode(' ');
  $donutTotal = max(1, array_sum($statusCounts->all()));
  $donutSegments = [];
  $donutStart = 0;
  $donutColors = [
    'menunggu' => '#FACC15',
    'ditinjau' => '#4F8FEF',
    'diverifikasi' => '#65A66B',
    'ditolak' => '#F97316',
  ];
  foreach ($statusCounts as $status => $count) {
    $donutEnd = $donutStart + ($count / $donutTotal * 100);
    $donutSegments[] = $donutColors[$status].' '.$donutStart.'% '.$donutEnd.'%';
    $donutStart = $donutEnd;
  }
@endphp

<x-page-header :eyebrow="$authUser->isRw() ? 'Pengurus RW' : 'Panitia'" title="Monitoring & Tinjauan Karya" text="Pantau statistik unggahan dan evaluasi karya peserta kompetisi." />

<section class="monitor-stats">
  <article class="monitor-stat">
    <span>Total Peserta</span><strong>{{ $participantCount }}</strong><small>{{ $workCount }} karya masuk</small>
  </article>
  <article class="monitor-stat">
    <span>Karya Masuk</span><strong>{{ $workCount }}</strong><small>Semua status karya</small>
  </article>
  <article class="monitor-stat monitor-stat-warning">
    <span>Perlu Ditinjau</span><strong>{{ $statusCounts['menunggu'] }}</strong><small>{{ $statusCounts['menunggu'] }} karya menunggu</small>
  </article>
  <article class="monitor-stat monitor-stat-success">
    <span>Sudah Ditinjau</span><strong>{{ $reviewedCount }}</strong><small>{{ $reviewedCount }} karya selesai</small>
  </article>
</section>

<section class="monitor-grid">
  <article class="panel monitor-chart">
    <div class="panel-h"><h2>Tren Unggahan Karya Harian</h2><small>14 hari terakhir</small></div>
    <div class="panel-b">
      <svg viewBox="0 0 {{ $chartWidth }} {{ $chartHeight }}" role="img" aria-label="Grafik tren unggahan karya 14 hari terakhir">
        <defs>
          <linearGradient id="uploadArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#F97316" stop-opacity=".32"/>
            <stop offset="100%" stop-color="#F97316" stop-opacity=".03"/>
          </linearGradient>
        </defs>
        <polygon points="0,{{ $chartHeight }} {{ $chartPoints }} {{ $chartWidth }},{{ $chartHeight }}" fill="url(#uploadArea)"/>
        <polyline points="{{ $chartPoints }}" fill="none" stroke="#EA580C" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
      <div class="monitor-chart-labels">
        @foreach ($dailyUploads as $day)<span>{{ $day['label'] }}</span>@endforeach
      </div>
    </div>
  </article>

  <article class="panel monitor-status">
    <div class="panel-h"><h2>Status Penilaian Karya</h2></div>
    <div class="panel-b">
      <div class="monitor-donut" style="background:conic-gradient({{ implode(',', $donutSegments) }})">
        <span><strong>{{ $workCount }}</strong>Karya</span>
      </div>
      <div class="monitor-legend">
        @foreach ($statusCounts as $status => $count)
          <span><i class="status-{{ $status }}"></i>{{ $statusLabels[$status] }}<b>{{ $count }}</b></span>
        @endforeach
      </div>
    </div>
  </article>
</section>

<section class="panel monitor-table">
  <div class="panel-h">
    <div><h2>Daftar Karya Terbaru untuk Ditinjau</h2><small>{{ $works->total() }} karya ditemukan</small></div>
    <a href="{{ route('panitia.karya.index') }}">Lihat semua</a>
  </div>
  <form method="get" action="{{ route('panitia.dashboard') }}" class="monitor-filter">
    <input class="input" type="search" name="q" value="{{ $search }}" placeholder="Cari nama peserta atau karya">
    <div class="monitor-tabs">
      <a href="{{ route('panitia.dashboard') }}" @class(['is-active' => $selectedStatus === null])>Semua ({{ $workCount }})</a>
      @foreach ($statuses as $status)
        <a href="{{ route('panitia.dashboard', ['status' => $status]) }}" @class(['is-active' => $selectedStatus === $status])>{{ $statusLabels[$status] }} ({{ $statusCounts[$status] }})</a>
      @endforeach
    </div>
    <button type="submit" class="btn btn-secondary btn-sm">Cari</button>
  </form>
  <div class="table-wrap">
    <table>
      <thead><tr><th>Karya</th><th>Peserta</th><th>Unggah</th><th>Status</th><th>Aksi</th></tr></thead>
      <tbody>
        @forelse ($works as $work)
          <tr>
            <td><div class="monitor-work"><img src="{{ route('karya.poster', $work) }}" width="48" height="48" alt="Poster {{ $work->judul }}" loading="lazy"><span><b>{{ $work->judul }}</b><small>{{ $work->nama_peserta }}</small></span></div></td>
            <td>{{ $work->user->name }}</td>
            <td>{{ $work->created_at->translatedFormat('j M Y, H:i') }}</td>
            <td><x-status-badge :status="$work->status" /></td>
            <td><x-button :href="route('panitia.karya.show', $work)" variant="secondary" small>Tinjau karya</x-button></td>
          </tr>
        @empty
          <tr><td colspan="5">Tidak ada karya yang sesuai.</td></tr>
        @endforelse
      </tbody>
    </table>
  </div>
  {{ $works->links('partials.pagination') }}
</section>
@endsection
