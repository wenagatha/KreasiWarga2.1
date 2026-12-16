@extends('layouts.panitia')

@section('title', 'Kelola Panitia')

@section('content')
<x-page-header eyebrow="Pengurus RW" title="Kelola panitia" text="Atur akun panitia dan penugasannya ke RT." />

<section class="competition-admin">
    <div class="competition-admin-toolbar">
        <div class="competition-admin-count">
            <strong>{{ $panitias->total() }}</strong>
            <span>akun panitia</span>
        </div>

        <a href="{{ route('panitia.staff.create') }}" class="btn btn-primary">
            <x-icon name="plus" />
            Tambah panitia
        </a>
    </div>

    <div class="competition-table-panel">
        <div class="competition-table-wrap">
            <table class="competition-table">
                <thead>
                    <tr>
                        <th>Nama</th>
                        <th>Email</th>
                        <th>RT</th>
                        <th>Status</th>
                        <th class="competition-actions-heading">Aksi</th>
                    </tr>
                </thead>
                <tbody>
                    @forelse ($panitias as $panitia)
                        <tr>
                            <td data-label="Nama"><strong>{{ $panitia->name }}</strong></td>
                            <td data-label="Email">{{ $panitia->email }}</td>
                            <td data-label="RT">{{ $panitia->rt?->nama ?? 'Belum ditentukan' }}</td>
                            <td data-label="Status">
                                @if ($panitia->aktif)
                                    <span class="competition-status status-active">Aktif</span>
                                @else
                                    <span class="competition-status status-ended">Nonaktif</span>
                                @endif
                            </td>
                            <td data-label="Aksi" class="competition-actions">
                                <a href="{{ route('panitia.staff.edit', $panitia) }}" class="competition-action competition-action-edit">
                                    Edit
                                </a>
                                <form method="POST" action="{{ route('panitia.staff.toggle-status', $panitia) }}">
                                    @csrf
                                    @method('PATCH')
                                    <button type="submit" class="competition-action competition-action-delete">
                                        {{ $panitia->aktif ? 'Nonaktifkan' : 'Aktifkan' }}
                                    </button>
                                </form>
                            </td>
                        </tr>
                    @empty
                        <tr>
                            <td colspan="5">
                                <div class="competition-empty">
                                    <x-icon name="users" />
                                    <h3>Belum ada panitia</h3>
                                    <p>Tambahkan panitia dan tetapkan RT penugasannya.</p>
                                    <a href="{{ route('panitia.staff.create') }}" class="btn btn-primary btn-sm">Tambah panitia</a>
                                </div>
                            </td>
                        </tr>
                    @endforelse
                </tbody>
            </table>
        </div>
    </div>

    {{ $panitias->links() }}
</section>
@endsection
