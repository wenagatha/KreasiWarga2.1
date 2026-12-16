
@extends('layouts.panitia')

@section('title', 'Kelola Lomba')

@section('content')
<x-page-header
    eyebrow="Panitia"
    title="Kelola lomba"
    text="Tambah, lihat, dan kelola kompetisi yang tersedia."
/>

<section class="competition-admin">
    <div class="competition-admin-toolbar">
        <div class="competition-admin-count">
            <strong>{{ $lombas->count() }}</strong>
            <span>lomba terdaftar</span>
        </div>

        <a href="{{ route('panitia.lomba.create') }}" class="btn btn-primary">
            <x-icon name="plus" />
            Tambah lomba
        </a>
    </div>

@if (session('success'))
    <div class="alert alert-success" role="status">{{ session('success') }}</div>
@endif

@if (session('error'))
    <div class="alert alert-error" role="alert">{{ session('error') }}</div>
@endif

    <div class="competition-table-panel">
        <div class="competition-table-wrap">
            <table class="competition-table">
                <thead>
                    <tr>
                        <th>Nama lomba</th>
                        <th>Cakupan</th>
                        <th>Batas pendaftaran</th>
                        <th>Peserta</th>
                        <th>Status</th>
                        <th>Pembuat</th>
                        <th class="competition-actions-heading">Aksi</th>
                    </tr>
                </thead>

                <tbody>
            @forelse ($lombas as $lomba)
                <tr>
                    <td data-label="Nama lomba">
                        <div class="competition-name">
                            @if ($lomba->cover_url)
                                <img src="{{ $lomba->cover_url }}" alt="Poster lomba {{ $lomba->nama }}" loading="lazy">
                            @else
                                <span class="competition-name-placeholder"><x-icon name="trophy" /></span>
                            @endif
                            <div>
                                <strong>{{ $lomba->nama }}</strong>
                                <span>{{ $lomba->kategori ?: 'Tanpa kategori' }}</span>
                            </div>
                        </div>
                    </td>

                    <td data-label="Cakupan">
                        @if ($lomba->cakupan === 'semua')
                            <span class="competition-scope scope-all">Semua RT</span>
                        @else
                            <span class="competition-scope">
                                {{ $lomba->rts->pluck('nama')->filter()->implode(', ') ?: $lomba->rts->pluck('kode')->filter()->implode(', ') ?: 'RT tertentu' }}
                            </span>
                        @endif
                    </td>

                    <td data-label="Batas pendaftaran">
                        <time class="competition-deadline" datetime="{{ $lomba->batas_pendaftaran?->toIso8601String() }}">
                            {{ $lomba->batas_pendaftaran?->translatedFormat('d M Y, H:i') ?? '-' }}
                        </time>
                    </td>

                    <td data-label="Peserta">
                        <span class="competition-participant">
                            <strong>{{ $lomba->karya_count }}</strong>
                            <span>peserta</span>
                        </span>
                    </td>

                    <td data-label="Status">
                        @if ($lomba->status === 'aktif')
                            <span class="competition-status status-active">Aktif</span>
                        @elseif ($lomba->status === 'draft')
                            <span class="competition-status status-draft">Draft</span>
                        @else
                            <span class="competition-status status-ended">Selesai</span>
                        @endif
                    </td>

                    <td data-label="Pembuat">
                        <span class="competition-maker">
                            {{ $lomba->pembuat?->name ?? 'Tidak diketahui' }}
                        </span>
                    </td>

                    <td data-label="Aksi" class="competition-actions">
                        @if ($lomba->dibuat_oleh === auth()->id())
                            <a
                                href="{{ route('panitia.lomba.edit', $lomba) }}"
                                class="competition-action competition-action-edit"
                                aria-label="Edit lomba {{ $lomba->nama }}"
                            >
                                Edit
                            </a>

                            <button
                                type="button"
                                class="competition-action competition-action-delete"
                                aria-label="Hapus lomba {{ $lomba->nama }}"
                                onclick="document.getElementById('hapus-lomba-{{ $lomba->id }}').showModal()"
                            >
                                Hapus
                            </button>

                            <dialog
                                id="hapus-lomba-{{ $lomba->id }}"
                                class="confirm-dialog"
                                aria-labelledby="hapus-lomba-title-{{ $lomba->id }}"
                                aria-describedby="hapus-lomba-desc-{{ $lomba->id }}"
                                onclick="if (event.target === this) this.close()"
                            >
                                <form method="POST" action="{{ route('panitia.lomba.destroy', $lomba) }}">
                                    @csrf
                                    @method('DELETE')
                                    <div class="confirm-body">
                                        <h2 id="hapus-lomba-title-{{ $lomba->id }}">Hapus lomba?</h2>
                                        <p id="hapus-lomba-desc-{{ $lomba->id }}">
                                            Yakin ingin menghapus lomba <strong>{{ $lomba->nama }}</strong>? Tindakan ini tidak dapat dibatalkan.
                                        </p>
                                        <div class="confirm-actions">
                                            <button type="button" class="btn btn-secondary" onclick="this.closest('dialog').close()">Tidak, batal</button>
                                            <button type="submit" class="btn confirm-yes">Ya, hapus</button>
                                        </div>
                                    </div>
                                </form>
                            </dialog>
                        @else
                            <span class="competition-readonly">Hanya bisa dilihat</span>
                        @endif
                    </td>
                </tr>
            @empty
                <tr>
                    <td colspan="7">
                        <div class="competition-empty">
                            <x-icon name="trophy" />
                            <h3>Belum ada lomba</h3>
                            <p>Tambahkan lomba pertama untuk mulai membuka pendaftaran.</p>
                            <a href="{{ route('panitia.lomba.create') }}" class="btn btn-primary btn-sm">Tambah lomba</a>
                        </div>
                    </td>
                </tr>
            @endforelse
                </tbody>
            </table>
        </div>
    </div>
</section>
@endsection
