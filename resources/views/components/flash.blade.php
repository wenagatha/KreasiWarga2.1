@props(['inApp' => false])
@if (session('success') || session('error') || $errors->any())
  <div {{ $attributes->class(['flash-stack', 'in-app' => $inApp]) }}>
    @if (session('success'))
      <div class="flash ok" role="status"><x-icon name="check" />{{ session('success') }}</div>
    @endif
    @if (session('error'))
      <div class="flash err" role="alert"><x-icon name="alert" />{{ session('error') }}</div>
    @endif
    @if ($errors->any())
      <div class="flash err" role="alert"><x-icon name="alert" />Ada isian yang perlu diperbaiki. {{ $errors->first() }}</div>
    @endif
  </div>
@endif
