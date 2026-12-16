@extends('layouts.panitia')

@section('title', 'Tambah Panitia')

@section('content')
<x-page-header eyebrow="Pengurus RW" title="Tambah panitia" text="Buat akun panitia dan tetapkan RT tempat bertugas.">
    <x-slot:actions>
        <a href="{{ route('panitia.staff.index') }}" class="btn">Kembali</a>
        <button type="submit" form="panitia-form" class="btn btn-primary">Simpan akun</button>
    </x-slot:actions>
</x-page-header>

<section class="panel">
    <div class="panel-b">
        <form id="panitia-form" method="POST" action="{{ route('panitia.staff.store') }}" class="form-stack">
            @csrf
            <x-field name="name" label="Nama panitia" required maxlength="120" />
            <x-field name="email" type="email" label="Email" required maxlength="120" autocomplete="email" />
            <x-field name="password" type="password" label="Kata sandi awal" required autocomplete="new-password" hint="Minimal 8 karakter." />
            <x-field name="password_confirmation" type="password" label="Konfirmasi kata sandi" required autocomplete="new-password" />
            <x-field name="rt_id" type="select" label="RT penugasan" required>
                <option value="">Pilih RT</option>
                @foreach ($rts as $rt)
                    <option value="{{ $rt->id }}" @selected((string) old('rt_id') === (string) $rt->id)>
                        {{ $rt->nama }}@if ($rt->kode !== $rt->nama) ({{ $rt->kode }})@endif
                    </option>
                @endforeach
                <option value="custom" @selected(old('rt_id') === 'custom')>Masukkan RT lainnya</option>
            </x-field>
            <div id="rt-baru-fields" @if (old('rt_id') !== 'custom') hidden @endif>
                <x-field name="rt_baru_kode" label="Kode RT" maxlength="20" hint="Kode harus unik, contoh: RT-03. Nama RT dibuat otomatis." data-rt-required />
            </div>
            @if ($rts->isEmpty())
                <p class="muted">Belum ada RT aktif. Pilih “Masukkan RT lainnya” untuk menambahkannya.</p>
            @endif
            <button type="submit" class="btn btn-primary">Simpan akun</button>
        </form>
    </div>
</section>

<script>
    const rtSelect = document.getElementById('f-rt_id');
    const newRtFields = document.getElementById('rt-baru-fields');

    function toggleNewRtFields() {
        const isCustom = rtSelect.value === 'custom';
        newRtFields.hidden = !isCustom;
        newRtFields.querySelectorAll('[data-rt-required]').forEach((field) => {
            field.required = isCustom;
        });
    }

    rtSelect.addEventListener('change', toggleNewRtFields);
    toggleNewRtFields();
</script>
@endsection
