@props(['eyebrow', 'title', 'text' => null])
<div class="ph">
  <div>
    <span class="eyebrow">{{ $eyebrow }}</span>
    <h1>{{ $title }}</h1>
    @if ($text)<p>{{ $text }}</p>@endif
  </div>
  @if (isset($actions) && $actions->isNotEmpty())<div>{{ $actions }}</div>@endif
</div>
