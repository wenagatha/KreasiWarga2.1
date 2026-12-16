@props(['work', 'tilt' => 1])
<figure class="polaroid t{{ ($tilt % 3) + 1 }}">
  <span class="tape" aria-hidden="true"></span>
  @if ($work->peringkat)<span class="win">{{ $work->peringkat }}</span>@endif
  <a href="{{ route('gallery.show', $work) }}" aria-label="Lihat karya {{ $work->judul }}">
    <img src="{{ route('karya.poster', $work) }}" alt="Poster “{{ $work->judul }}” karya {{ $work->nama_peserta }}" loading="lazy">
  </a>
  <figcaption class="cap"><b>{{ $work->judul }}</b>{{ $work->nama_peserta }}</figcaption>
</figure>
