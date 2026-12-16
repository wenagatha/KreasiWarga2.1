@extends('layouts.panitia')

@section('title', 'AI Detector')

@section('content')
<x-page-header eyebrow="Panitia" title="AI Detector" text="Urutan berdasarkan skor tertinggi." />
<section class="panel"><div class="table-wrap"><table><thead><tr><th>Karya</th><th>Status</th><th>Skor</th><th>Perlu cek</th><th>Aksi</th></tr></thead><tbody>
@forelse ($works as $work)<tr><td>{{ $work->judul }}</td><td>{{ $work->ai_status }}</td><td>{{ $work->ai_skor ?? '—' }}</td><td>{{ $work->perlu_cek_ai ? 'Ya' : 'Tidak' }}</td><td>@if ($work->perlu_cek_ai && in_array($work->ai_status,['gagal','dilewati']))<form method="post" action="{{ route('panitia.detector.retry',$work) }}">@csrf<x-button type="submit" small>Cek ulang</x-button></form>@endif</td></tr>@empty<tr><td colspan="5">Belum ada karya.</td></tr>@endforelse
</tbody></table></div></section>
{{ $works->links('partials.pagination') }}
@endsection
