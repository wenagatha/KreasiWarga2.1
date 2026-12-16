@extends('layouts.panitia')

@section('title', 'Karya peserta')

@section('content')
<x-page-header eyebrow="Panitia" title="Karya peserta" text="Filter dan tinjau karya." />
<form method="get" action="{{ route('panitia.karya.index') }}" class="filter-bar">
  <input class="input" type="search" name="q" value="{{ $search }}" placeholder="Cari nama atau judul">
  <select class="input" name="status"><option value="">Semua status</option>@foreach ($statuses as $status)<option value="{{ $status }}" @selected($selectedStatus === $status)>{{ $status }}</option>@endforeach</select>
  <x-button type="submit" small>Terapkan</x-button>
</form>
<section class="panel" style="margin-top:16px"><div class="table-wrap"><table><thead><tr><th>Peserta</th><th>Judul</th><th>Status</th><th>Aksi</th></tr></thead><tbody>
@forelse ($works as $work)<tr><td>{{ $work->nama_peserta }}</td><td>{{ $work->judul }}</td><td><x-status-badge :status="$work->status" /></td><td><x-button :href="route('panitia.karya.show',$work)" variant="secondary" small>Tinjau</x-button></td></tr>@empty<tr><td colspan="4">Tidak ada karya.</td></tr>@endforelse
</tbody></table></div></section>
{{ $works->links('partials.pagination') }}
@endsection
