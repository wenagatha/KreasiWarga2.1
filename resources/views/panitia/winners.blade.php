@extends('layouts.panitia')

@section('title', 'Pemenang')

@section('content')
<x-page-header eyebrow="Panitia" title="Pemenang" text="Pilih tepat tiga kandidat." />
<section class="panel"><div class="panel-b">
  <form method="post" action="{{ route('panitia.winners.save') }}" class="form-stack">
    @csrf
    @for ($rank = 1; $rank <= 3; $rank++)
      <label class="f" for="rank-{{ $rank }}">Peringkat {{ $rank }}</label>
      <select id="rank-{{ $rank }}" name="peringkat[]" class="input" required><option value="">Pilih kandidat</option>@foreach ($candidates as $candidate)<option value="{{ $candidate->id }}">{{ $candidate->judul }} — {{ $candidate->nama_peserta }}</option>@endforeach</select>
    @endfor
    <x-button type="submit">Simpan pemenang</x-button>
  </form>
</div></section>
<section class="panel" style="margin-top:16px"><div class="panel-h"><h2>Pemenang saat ini</h2></div><div class="panel-b">
  @forelse ($winners as $winner)<p>Peringkat {{ $winner->peringkat }} — {{ $winner->judul }} @if ($winner->diumumkan_pada)(dipublikasikan)@endif</p>@empty<p>Belum dipilih.</p>@endforelse
  @if ($winners->count() === 3)<form method="post" action="{{ route('panitia.winners.publish') }}">@csrf<x-button type="submit">Publikasikan pemenang</x-button></form>@endif
</div></section>
@endsection
