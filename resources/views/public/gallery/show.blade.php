@extends('layouts.public')

@section('title', $work->judul)

@section('content')
<div class="wrap">
  <div class="detail">
    <div class="poster"><img src="{{ route('karya.poster', $work) }}" alt="Poster “{{ $work->judul }}” karya {{ $work->nama_peserta }}" style="aspect-ratio:auto"></div>
    <div>
      <a href="{{ route('gallery.index') }}" class="muted" style="font-size:13px;font-weight:700">&larr; Galeri karya</a>
      @if ($work->peringkat)<div style="margin-top:14px"><span class="badge b-soon">{{ $work->peringkat }}</span></div>@endif
      <h1>{{ $work->judul }}</h1>
      <div class="facts">
        <div class="fact"><small>Karya</small><b>{{ $work->nama_peserta }}</b></div>
        <div class="fact"><small>Deskripsi</small><b>{{ $work->deskripsi }}</b></div>
      </div>
    </div>
  </div>
</div>
@endsection
