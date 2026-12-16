<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="csrf-token" content="{{ csrf_token() }}">
  <title>@yield('title', 'KreasiWarga') — KreasiWarga</title>
  <meta name="description" content="@yield('description', 'KreasiWarga: platform kreativitas warga untuk perlombaan, pengumpulan karya digital, dan penilaian di lingkungan RT/RW.')">
  <link rel="icon" href="{{ asset('favicon.ico') }}">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,800&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="{{ asset('css/kreasiwarga.css') }}?v={{ filemtime(public_path('css/kreasiwarga.css')) }}">
  @stack('styles')
</head>
<body>
  @include('partials.icons')
  @yield('body')
  <script src="{{ asset('js/kreasiwarga.js') }}?v={{ filemtime(public_path('js/kreasiwarga.js')) }}" defer></script>
  @stack('scripts')
</body>
</html>
