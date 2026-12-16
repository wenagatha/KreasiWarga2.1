@extends('layouts.panitia')

@section('title', 'Edit Panitia')

@section('content')
<x-page-header eyebrow="Pengurus RW" title="Edit panitia" text="Perbarui data dan RT penugasan panitia.">
    <x-slot:actions>
        <a href="{{ route('panitia.staff.index') }}" class="btn">Kembali</a>
        <button type="submit" form="panitia-form" class="btn btn-primary">Simpan perubahan</button>
    </x-slot:actions>
</x-page-header>

<section class="panel">
    <div class="panel-b">
        <form id="panitia-form" method="POST" action="{{ route('panitia.staff.update', $panitia) }}" class="form-stack">
            @csrf
            @method('PUT')
            <x-field name="name" label="Nama panitia" required maxlength="120" :value="$panitia->name" />
            <x-field name="email" type="email" label="Email" required maxlength="120" :value="$panitia->email" autocomplete="email" />
            <x-field name="rt_id" type="select" label="RT penugasan" required>
                <option value="">Pilih RT</option>
                @foreach ($rts as $rt)
                    <option value="{{ $rt->id }}" @selected((string) old('rt_id', $panitia->rt_id) === (string) $rt->id)>
                        {{ $rt->nama }}@if ($rt->kode !== $rt->nama) ({{ $rt->kode }})@endif
                    </option>
                @endforeach
                <option value="custom" @selected(old('rt_id') === 'custom')>Masukkan RT lainnya</option>
            </x-field>
            <div id="rt-baru-fields" @if (old('rt_id') !== 'custom') hidden @endif>
                <x-field name="rt_baru_kode" label="Kode RT" maxlength="20" hint="Kode harus unik, contoh: RT-03. Nama RT dibuat otomatis." data-rt-required />
            </div>
            <button type="submit" class="btn btn-primary">Simpan perubahan</button>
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
