@extends('layouts.panitia')

@section('title', 'Pengumuman')

@section('content')
<x-page-header eyebrow="Panitia" title="Pengumuman" text="Kelola pengumuman publik." />
<section class="panel"><div class="panel-b">
  <form method="post" action="{{ route('panitia.announcements.store') }}" class="form-stack">@csrf
    <x-field name="judul" label="Judul" required />
    <x-field name="isi" type="textarea" label="Isi" required rows="4" />
    <x-field name="kategori" type="select" label="Kategori" required><option value="umum">Umum</option><option value="jadwal">Jadwal</option><option value="hasil">Hasil lomba</option></x-field>
    <label><input type="checkbox" name="dipublikasi" value="1" checked> Dipublikasi</label>
    <label><input type="checkbox" name="disematkan" value="1"> Disematkan</label>
    <x-button type="submit">Tambah pengumuman</x-button>
  </form>
</div></section>
<section class="panel" style="margin-top:16px"><div class="panel-b">
  @forelse ($announcements as $announcement)<article><h3>{{ $announcement->judul }}</h3><p>{{ $announcement->isi }}</p>
    <form method="post" action="{{ route('panitia.announcements.update',$announcement) }}">@csrf
      <input type="hidden" name="judul" value="{{ $announcement->judul }}"><textarea name="isi" class="input">{{ $announcement->isi }}</textarea>
      <input type="hidden" name="kategori" value="{{ $announcement->kategori }}">
      <input type="checkbox" name="dipublikasi" value="1" @checked($announcement->dipublikasi)> Dipublikasi
      <input type="checkbox" name="disematkan" value="1" @checked($announcement->disematkan)> Disematkan
      <x-button type="submit" small>Perbarui</x-button>
    </form>
    <form method="post" action="{{ route('panitia.announcements.delete',$announcement) }}">@csrf<x-button type="submit" variant="secondary" small>Hapus</x-button></form>
  </article>@empty<p>Belum ada pengumuman.</p>@endforelse
</div></section>
{{ $announcements->links('partials.pagination') }}
@endsection
