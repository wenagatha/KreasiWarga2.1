@props(['label', 'value', 'note' => null, 'color' => 'orange'])
<div class="stat">
  <span class="k"><i style="background:var(--{{ $color }})"></i>{{ $label }}</span>
  <span class="v">{{ $value }}</span>
  @if ($note)<span class="d">{{ $note }}</span>@endif
</div>
