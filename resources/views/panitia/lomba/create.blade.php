
@extends('layouts.panitia')

@section('title', 'Tambah Lomba')

@section('content')
<x-page-header
    eyebrow="Kelola Lomba"
    title="Tambah lomba"
    text="Isi informasi kompetisi yang ingin diselenggarakan."
>
    <x-slot:actions>
        <a href="{{ route('panitia.lomba.index') }}" class="btn">Batal</a>
        <button type="submit" form="lomba-form" class="btn btn-primary">Simpan lomba</button>
    </x-slot:actions>
</x-page-header>

<form id="lomba-form" method="POST" action="{{ route('panitia.lomba.store') }}" class="lomba-form-card" enctype="multipart/form-data">
    @csrf

    <div class="lomba-form-grid">
        <div class="lomba-form-column">
            <x-field name="nama" label="Nama lomba" required maxlength="200" placeholder="Contoh: Lomba Desain Poster 17 Agustus" />
            <x-field name="tagline" label="Tagline" placeholder="Slogan atau tema singkat lomba" />
            <x-field name="kategori" label="Kategori" placeholder="Contoh: Lingkungan / Seni / Umum" />
            <x-field name="deskripsi" type="textarea" label="Deskripsi lomba" rows="5" placeholder="Tuliskan deskripsi singkat, latar belakang, dan tujuan lomba." />
            <x-field name="ketentuan_text" type="textarea" label="Ketentuan lomba" rows="5" placeholder="Tulis satu ketentuan pada setiap baris." />
        </div>

        <div class="lomba-form-column">
            <section class="lomba-form-panel">
                <h2>Upload Gambar / Cover Lomba</h2>
                <div class="lomba-upload">
                    <span class="lomba-upload-icon"><x-icon name="upload" /></span>
                    <strong>Pilih file gambar cover</strong>
                    <small>JPG, JPEG, PNG, atau WebP. Maksimal 5 MB.</small>
                    <x-field
                        name="gambar"
                        type="file"
                        label="File cover lomba"
                        accept=".jpg,.jpeg,.png,.webp"
                    />
                </div>
            </section>

            <section class="lomba-form-panel">
                <h2>Jadwal Pendaftaran</h2>
                <div class="schedule-field" data-schedule-field>
                    <label class="f" for="buka_pendaftaran-display">Waktu buka pendaftaran</label>
                    <div class="schedule-control">
                        <input id="buka_pendaftaran-display" class="schedule-date input" type="text" value="{{ old('buka_pendaftaran') ? \Illuminate\Support\Carbon::parse(old('buka_pendaftaran'))->translatedFormat('d M Y') : '' }}" placeholder="Pilih tanggal" readonly>
                        <select class="schedule-time input" aria-label="Jam buka pendaftaran">
                            @for ($jam = 0; $jam < 24; $jam++)
                                @for ($menit = 0; $menit < 60; $menit += 30)
                                    @php($value = sprintf('%02d:%02d', $jam, $menit))
                                    <option value="{{ $value }}" @selected(old('buka_pendaftaran') && \Illuminate\Support\Carbon::parse(old('buka_pendaftaran'))->format('H:i') === $value)>
                                        {{ $value }}
                                    </option>
                                @endfor
                            @endfor
                        </select>
                        <input type="hidden" name="buka_pendaftaran" data-schedule-value value="{{ old('buka_pendaftaran') }}">
                    </div>
                    @error('buka_pendaftaran') <p class="field-err">{{ $message }}</p> @enderror
                </div>
                <div class="schedule-field" data-schedule-field>
                    <label class="f" for="batas_pendaftaran-display">Batas pendaftaran <span aria-hidden="true" style="color:var(--orange-deep)">*</span></label>
                    <div class="schedule-control">
                        <input id="batas_pendaftaran-display" class="schedule-date input" type="text" value="{{ old('batas_pendaftaran') ? \Illuminate\Support\Carbon::parse(old('batas_pendaftaran'))->translatedFormat('d M Y') : '' }}" placeholder="Pilih tanggal" readonly required>
                        <select class="schedule-time input" aria-label="Jam batas pendaftaran">
                            @for ($jam = 0; $jam < 24; $jam++)
                                @for ($menit = 0; $menit < 60; $menit += 30)
                                    @php($value = sprintf('%02d:%02d', $jam, $menit))
                                    <option value="{{ $value }}" @selected(old('batas_pendaftaran') && \Illuminate\Support\Carbon::parse(old('batas_pendaftaran'))->format('H:i') === $value)>
                                        {{ $value }}
                                    </option>
                                @endfor
                            @endfor
                        </select>
                        <input type="hidden" name="batas_pendaftaran" data-schedule-value value="{{ old('batas_pendaftaran') }}" required>
                    </div>
                    @error('batas_pendaftaran') <p class="field-err">{{ $message }}</p> @enderror
                </div>
            </section>

            <section class="lomba-form-panel">
                <h2>Cakupan Peserta</h2>
                <x-field name="cakupan" type="select" label="Cakupan peserta" required>
                    <option value="semua" @selected(old('cakupan', 'semua') === 'semua')>Semua RT</option>
                    <option value="rt" @selected(old('cakupan') === 'rt')>RT tertentu</option>
                </x-field>

                <div id="pilihan-rt" class="lomba-rt-options" hidden>
                    <x-field name="rt_id" type="select" label="RT peserta" :required="old('cakupan', 'semua') === 'rt'">
                        <option value="">Pilih RT</option>
                        @foreach ($rts as $rt)
                            <option value="{{ $rt->id }}" @selected((string) old('rt_id') === (string) $rt->id)>
                                {{ $rt->nama }}@if ($rt->kode !== $rt->nama) ({{ $rt->kode }})@endif
                            </option>
                        @endforeach
                    </x-field>

                    @if ($rts->isEmpty())
                        <p class="muted">RT aktif untuk akun panitia ini belum ditetapkan.</p>
                    @endif
                    @error('rt_id') <p class="field-err">{{ $message }}</p> @enderror
                </div>
            </section>

            <section class="lomba-form-panel">
                <h2>Status Lomba</h2>
                <x-field name="status" type="select" label="Status lomba" required>
                    <option value="aktif" @selected(old('status', 'aktif') === 'aktif')>Aktif</option>
                    <option value="draft" @selected(old('status') === 'draft')>Draft</option>
                    <option value="selesai" @selected(old('status') === 'selesai')>Selesai</option>
                </x-field>
            </section>
        </div>
    </div>

    <div class="lomba-form-actions">
        <button type="submit" class="btn btn-primary">Simpan lomba</button>
        <a href="{{ route('panitia.lomba.index') }}" class="btn">Batal</a>
    </div>
</form>

<script>
    const cakupan = document.querySelector('[name="cakupan"]');
    const pilihanRt = document.getElementById('pilihan-rt');
    const rtSelect = document.querySelector('[name="rt_id"]');

    function aturPilihanRt() {
        pilihanRt.hidden = cakupan.value !== 'rt';
        rtSelect.required = cakupan.value === 'rt';
    }

    cakupan.addEventListener('change', aturPilihanRt);
    aturPilihanRt();
</script>
@endsection
