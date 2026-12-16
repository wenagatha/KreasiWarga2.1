@extends('layouts.app')

@section('body')
<div class="auth">
  <div class="auth-form">
    <x-logo />
    <x-flash in-app />
    @yield('content')
  </div>
  <div class="auth-art" aria-hidden="true"><img src="{{ asset('images/kreasiwarga/hero.jpg') }}" alt=""></div>
</div>
@endsection
