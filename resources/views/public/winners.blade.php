@extends('layouts.public')

@section('title', 'Pemenang')

@section('content')
<div class="wrap page-pad">
  <h1>Pemenang KreasiWarga</h1>
  @forelse ($winners as $winner)
    <article class="panel" style="margin-bottom:16px">
      <div class="panel-b"><h2>Peringkat {{ $winner->peringkat }} — {{ $winner->judul }}</h2><p>{{ $winner->nama_peserta }}</p></div>
    </article>
  @empty
    <x-empty-state title="Belum ada pemenang" text="Pemenang akan tampil setelah panitia memublikasikan hasil." />
  @endforelse
</div>
@endsection
