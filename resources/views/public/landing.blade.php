@extends('layouts.public')

@section('title', 'Karya warga, dipajang bersama')

@section('content')
<section class="hero">
  <div class="wrap hero-grid">
    <div class="hero-copy">
      <span class="eyebrow rise">
        <x-icon name="star" width="16" height="16" style="color:var(--orange)" />
        Lomba kreatif tingkat RT/RW
      </span>
      <h1 class="rise d1" style="margin-top:14px">
        Karya warga,<br>
        <span class="squiggle o">dipajang<svg style="color:var(--yellow)"><use href="#i-squiggle"/></svg></span> bersama.
      </h1>
      <p class="lead rise d2">{{ $lomba['deskripsi'] }}</p>
      <div class="cta rise d3">
        <x-button :href="$authUser ? route('karya.upload') : route('signup')">Ikut lomba <x-icon name="arrow" /></x-button>
        <x-button :href="route('gallery.index')" variant="secondary">Lihat Galeri Karya</x-button>
      </div>

    <div class="hero-stats rise d4">
      <div class="hero-stat-card">
        <strong>1</strong>
        <span>Lomba aktif</span>
      </div>
    
      <div class="hero-stat-card">
        <strong>{{ number_format($stats['participants'], 0, ',', '.') }}</strong>
        <span>Total peserta</span>
      </div>
    
      <div class="hero-stat-card">
        <strong>{{ number_format($stats['works'], 0, ',', '.') }}</strong>
        <span>Karya terkumpul</span>
      </div>
    </div>
    
    </div>
    <div class="hero-art rise d2" data-hero-slider role="region" aria-label="Galeri ilustrasi KreasiWarga">
      <span class="sticker s1">Gratis ikut!</span>
      <div class="hero-slide is-active" data-hero-slide aria-hidden="false">
        <img src="{{ asset('images/kreasiwarga/hero.jpg') }}" width="1400" height="764" alt="Ilustrasi warga dari berbagai usia memegang poster karya bersama di depan gapura RT/RW">
      </div>
      <div class="hero-slide" data-hero-slide aria-hidden="true">
        <img src="{{ asset('images/kreasiwarga/poster-2.jpg') }}" width="768" height="1024" alt="Ilustrasi warga bergotong royong membangun rumah adat" loading="lazy">
      </div>
      <div class="hero-slide" data-hero-slide aria-hidden="true">
        <img src="{{ asset('images/kreasiwarga/poster-3.jpg') }}" width="768" height="1024" alt="Ilustrasi warga merayakan kemerdekaan bersama" loading="lazy">
      </div>
      <div class="hero-dots" aria-label="Pilih ilustrasi">
        <button type="button" class="is-active" data-hero-dot aria-label="Tampilkan ilustrasi 1" aria-current="true"></button>
        <button type="button" data-hero-dot aria-label="Tampilkan ilustrasi 2"></button>
        <button type="button" data-hero-dot aria-label="Tampilkan ilustrasi 3"></button>
      </div>
    </div>
  </div>
</section>

<section class="band" id="cara-ikut" aria-labelledby="how-title">
  <svg class="doodle" width="140" height="80" style="right:4%;top:28px;color:var(--yellow)" aria-hidden="true"><use href="#i-curly"/></svg>
  <svg class="doodle env-star" width="54" height="54" aria-hidden="true"><use href="#i-star"/></svg>
  <svg class="doodle env-spark" width="42" height="42" aria-hidden="true"><use href="#i-spark"/></svg>
  <div class="wrap">
    <span class="eyebrow" style="color:var(--yellow)">Cara ikut</span>
    <h2 id="how-title" style="margin-top:8px">Empat langkah, dari ide ke panggung.</h2>
    <p class="sub">Tidak perlu jago desain atau paham teknologi. Alurnya sederhana dan statusnya selalu terlihat.</p>
    <ol class="steps" role="list">
      <li class="step">
        <span class="no">Langkah 1</span>
        <div class="ic" style="background:var(--yellow)"><x-icon name="user" /></div>
        <h3>Buat akun</h3>
        <p>Daftar dengan email, lalu lengkapi data diri dan alamat tempat tinggalmu.</p>
      </li>
      <li class="step">
        <span class="no">Langkah 2</span>
        <div class="ic" style="background:var(--pink)"><x-icon name="flag" /></div>
        <h3>Pilih lomba</h3>
        <p>Baca tema, ketentuan, dan jadwal. Klik daftar selagi periode masih dibuka.</p>
      </li>
      <li class="step">
        <span class="no">Langkah 3</span>
        <div class="ic" style="background:#CFE0FB"><x-icon name="upload" /></div>
        <h3>Unggah karya</h3>
        <p>Kirim poster dalam format JPG, PNG, atau PDF sebelum tenggat lomba.</p>
      </li>
      <li class="step">
        <span class="no">Langkah 4</span>
        <div class="ic" style="background:#CFE8D1"><x-icon name="trophy" /></div>
        <h3>Pantau status</h3>
        <p>Lihat status verifikasi dan catatan revisi dari panitia di dashboard-mu.</p>
      </li>
    </ol>
  </div>
</section>


<section class="s landing-competitions" aria-labelledby="competitions-title">
  <div class="wrap">
    <div class="shead">
      <div>
        <span class="eyebrow">Sedang berlangsung</span>
        <h2 id="competitions-title">Kompetisi pilihan</h2>
        <p>Lomba yang sedang membuka pendaftaran dan yang akan segera dimulai.</p>
      </div>
      @if (count($competitions) > 1)
        <x-button variant="secondary">Semua kompetisi <x-icon name="arrow" /></x-button>
      @endif
    </div>
    <div class="comp-grid">
      @foreach ($competitions as $competition)
        @if ($competition['is_open'])
          <a href="{{ $authUser ? route('lomba.register', $competition['slug']) : route('signup') }}" class="comp landing-comp is-open" aria-label="Daftar lomba {{ $competition['nama'] }}">
        @else
          <div class="comp landing-comp">
        @endif
          <div class="cover">
            <img
                src="{{($competition['gambar']) }}"
                width="768"
                height="1024"
                alt="Ilustrasi poster lomba {{ $competition['nama'] }}"
                loading="lazy"
            >
            <span class="badge {{ $competition['status_class'] }}">{{ $competition['status'] }}</span>
          </div>
          <div class="body">
            <span class="cat">{{ $competition['kategori'] }}</span>
            <h3>{{ $competition['nama'] }}</h3>
            <p>{{ $competition['deskripsi'] }}</p>
            <div class="meta">
              <span><x-icon name="cal" />{{ $competition['date_label'] }}</span>
              @if ($competition['show_scope'])
                <span><x-icon name="pin" />{{ $competition['lingkup'] }}</span>
              @else
                <span><x-icon name="users" />{{ $competition['peserta'] }} peserta</span>
              @endif
            </div>
          </div>
        @if ($competition['is_open'])
          </a>
        @else
          </div>
        @endif
      @endforeach
    </div>
  </div>
</section>
<section class="s showcase" aria-labelledby="wall-title">
  <div class="wrap">
    <div class="shead">
      <div>
        <span class="eyebrow">Galeri warga</span>
        <h2 id="wall-title">Dinding karya warga</h2>
        <p>Karya yang sudah diverifikasi panitia.</p>
      </div>
      @if ($works->isNotEmpty())
        <x-button :href="route('gallery.index')" variant="secondary">Lihat semua karya <x-icon name="arrow" /></x-button>
      @endif
    </div>

    @if ($works->isEmpty())
      <x-empty-state title="Belum ada karya di galeri" text="Karya terverifikasi akan tampil di sini setelah dipilih panitia.">
        <x-button :href="$authUser ? route('karya.upload') : route('signup')" small>Ikut kompetisi</x-button>
      </x-empty-state>
    @else
      <div class="wall">
        @foreach ($works as $i => $work)
          <x-artwork-card :work="$work" :tilt="$i" />
        @endforeach
      </div>
    @endif
  </div>
</section>

<section aria-labelledby="cta-title" style="padding-top:72px">
  <div class="wrap">
    <div class="cta-box">
      <svg class="doodle" width="60" height="60" style="right:30%;top:16px;color:var(--yellow)" aria-hidden="true"><use href="#i-spark"/></svg>
      <h2 id="cta-title">Punya ide? Lingkunganmu menunggu karyamu.</h2>
      <x-button :href="$authUser ? route('karya.upload') : route('signup')" variant="secondary">Daftar &amp; ikut lomba <x-icon name="arrow" /></x-button>
    </div>
  </div>
</section>
@endsection
