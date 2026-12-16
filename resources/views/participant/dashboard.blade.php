@extends('layouts.participant')

@section('title', 'Beranda peserta')

@section('content')
<section class="welcome">
  <div><span class="eyebrow">{{ now()->translatedFormat('l, j F Y') }}</span><h1>Halo, {{ $user->name }}!</h1><p>Kelola karya lomba dan pantau aktivitasmu.</p></div>
</section>

<section class="participant-competitions" aria-labelledby="competitions-title">
  <div class="shead">
    <div>
      <span class="eyebrow">Sedang berlangsung</span>
      <h2 id="competitions-title">Kompetisi pilihan</h2>
      <p>Lomba yang sedang membuka pendaftaran dan yang akan segera dimulai.</p>
    </div>
    @if (count($competitions) > 1)
      <x-button variant="secondary">Semua kompetisi <x-icon name="arrow" /></x-button>
    @endif
  </div>
  <div class="participant-comp-grid">
    @foreach ($competitions as $competition)
      @if ($competition['is_open'])
        <a href="{{ route('lomba.register', $competition['slug']) }}" class="comp comp-featured is-open" aria-label="Daftar lomba {{ $competition['nama'] }}">
      @else
        <div class="comp comp-featured">
      @endif
        <div class="cover">
          <img src="{{ $competition['gambar'] }}" width="768" height="1024" alt="Ilustrasi poster lomba {{ $competition['nama'] }}" loading="lazy">
          <span class="badge {{ $competition['status_class'] }}">{{ $competition['status'] }}</span>
        </div>
        <div class="body">
          <div class="meta">
            <span><x-icon name="cal" />{{ $competition['date_label'] }}</span>
            @if ($competition['show_scope'])
              <span><x-icon name="pin" />{{ $competition['lingkup'] }}</span>
            @else
              <span><x-icon name="users" />{{ $competition['peserta'] }} peserta</span>
            @endif
          </div>
          <span class="cat">{{ $competition['kategori'] }}</span>
          <h3>{{ $competition['nama'] }}</h3>
          <p>{{ $competition['deskripsi'] }}</p>
          @if ($competition['is_open'])
            <span class="comp-action">Ikuti lomba <x-icon name="arrow" /></span>
          @endif
        </div>
      @if ($competition['is_open'])
        </a>
      @else
        </div>
      @endif
    @endforeach
  </div>
</section>

@php($annCategories = ['umum' => 'Umum', 'jadwal' => 'Jadwal', 'hasil' => 'Hasil lomba'])
<section class="panel" aria-labelledby="dashboard-ann-title">
  <div class="panel-h">
    <h2 id="dashboard-ann-title">Pengumuman terbaru</h2>
    <a href="{{ route('announcements.index') }}">Lihat semua</a>
  </div>
  @forelse ($announcements as $item)
    <article @class(['ann', 'pinned' => $item->disematkan])>
      <div class="date" aria-hidden="true"><small>{{ $item->created_at->translatedFormat('M') }}</small><b>{{ $item->created_at->format('d') }}</b></div>
      <div>
        @if ($item->disematkan)<span class="badge b-soon" style="margin-bottom:8px">Disematkan</span>@endif
        <h3>{{ $item->judul }}</h3>
        <p>{{ \Illuminate\Support\Str::limit($item->isi, 140) }}</p>
        <div class="m">
          <span @class(['badge', 'b-ok' => $item->kategori === 'hasil', 'b-review' => $item->kategori === 'jadwal', 'b-draft' => $item->kategori === 'umum'])>{{ $annCategories[$item->kategori] ?? 'Umum' }}</span>
          <span>{{ $item->penulis ?: 'Panitia' }} · <time datetime="{{ $item->created_at->toDateString() }}">{{ $item->created_at->translatedFormat('j F Y') }}</time></span>
        </div>
      </div>
    </article>
  @empty
    <div class="panel-b"><p class="muted">Belum ada pengumuman.</p></div>
  @endforelse
</section>

<div class="cols">
  <section class="panel"><div class="panel-h"><h2>Notifikasi terbaru</h2><a href="{{ route('participant.notifications') }}">Lihat semua</a></div><div class="panel-b">
    <div class="dashboard-feed">
    @forelse ($notifications as $notification)
      <article class="dashboard-feed-item {{ $notification->dibaca ? '' : 'is-unread' }}">
        <span class="dashboard-feed-icon"><x-icon name="bell" /></span>
        <div>
          <p>{{ $notification->pesan }}</p>
          <small>{{ $notification->created_at?->diffForHumans() ?? '-' }}</small>
        </div>
      </article>
    @empty
      <p class="muted">Belum ada notifikasi.</p>
    @endforelse
    </div>
  </div></section>
  <section class="panel"><div class="panel-h"><h2>Riwayat terbaru</h2><a href="{{ route('participant.history') }}">Lihat semua</a></div><div class="panel-b">
    <div class="dashboard-feed">
    @forelse ($history as $item)
      <article class="dashboard-feed-item">
        <span class="dashboard-feed-icon"><x-icon name="folder" /></span>
        <div>
          <b>{{ str_replace('_', ' ', ucfirst($item->aksi)) }}</b>
          <p>{{ $item->keterangan }}</p>
          <small>{{ $item->created_at?->diffForHumans() ?? '-' }}</small>
        </div>
      </article>
    @empty
      <p class="muted">Belum ada aktivitas.</p>
    @endforelse
    </div>
  </div></section>
</div>
@endsection
