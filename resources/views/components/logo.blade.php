@props(['href' => null, 'dark' => false])
<a href="{{ $href ?? route('home') }}" {{ $attributes->class(['logo']) }} aria-label="KreasiWarga beranda">
  <span class="logo-mark"><x-icon name="brush" /></span>
  <span>Kreasi<b>Warga</b></span>
</a>
