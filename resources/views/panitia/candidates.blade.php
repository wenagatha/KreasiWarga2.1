@extends('layouts.panitia')

@section('title', 'Kandidat')

@section('content')
<x-page-header eyebrow="Panitia" title="Kandidat" text="{{ $candidateCount }}/10 kandidat." />
<section class="panel"><div class="table-wrap"><table><thead><tr><th>Karya</th><th>Peserta</th><th>Kandidat</th><th>Aksi</th></tr></thead><tbody>
@forelse ($works as $work)<tr><td>{{ $work->judul }}</td><td>{{ $work->nama_peserta }}</td><td>{{ $work->is_kandidat ? 'Ya' : 'Tidak' }}</td><td><form method="post" action="{{ route('panitia.candidates.toggle',$work) }}">@csrf<x-button type="submit" variant="secondary" small>{{ $work->is_kandidat ? 'Lepas' : 'Pilih' }}</x-button></form></td></tr>@empty<tr><td colspan="4">Belum ada karya diverifikasi.</td></tr>@endforelse
</tbody></table></div></section>
{{ $works->links('partials.pagination') }}
@endsection
