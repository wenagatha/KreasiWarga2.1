@props(['href' => null, 'variant' => 'primary', 'small' => false, 'type' => 'button'])
@php($classes = ['btn', 'btn-'.$variant, 'btn-sm' => $small])
@if ($href)
  <a href="{{ $href }}" {{ $attributes->class($classes) }}>{{ $slot }}</a>
@else
  <button type="{{ $type }}" {{ $attributes->class($classes) }}>{{ $slot }}</button>
@endif
