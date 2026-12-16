@extends('layouts.public')

@section('title', 'Galeri Karya')
@section('description', 'Dinding karya terbaik warga dari kompetisi KreasiWarga.')

@section('content')
<div class="wrap page-pad">
  <span class="eyebrow">Galeri warga</span>
  <h1>Dinding karya warga</h1>
  <p class="muted" style="max-width:560px">Karya yang sudah diverifikasi panitia.</p>
  @if ($works->isEmpty())
    <x-empty-state title="Belum ada karya di galeri" text="Karya terverifikasi akan tampil di sini setelah dipilih panitia.">
      <x-button :href="$authUser ? route('karya.upload') : route('signup')" small>Ikut kompetisi</x-button>
    </x-empty-state>
  @else
    <div class="wall" style="padding:14px 0 20px">
      @foreach ($works as $i => $work)
        <x-artwork-card :work="$work" :tilt="$i" />
      @endforeach
    </div>
    {{ $works->links('partials.pagination') }}
  @endif
</div>
@endsection
