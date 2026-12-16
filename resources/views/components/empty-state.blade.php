@props(['title', 'text' => null])
<div class="empty">
  <span class="big">{{ $title }}</span>
  @if ($text)<p>{{ $text }}</p>@endif
  {{ $slot }}
</div>
