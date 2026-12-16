@if ($paginator->hasPages())
  <nav class="pager" role="navigation" aria-label="Halaman" style="justify-content:center;margin-top:34px;flex-wrap:wrap">
    @if ($paginator->onFirstPage())
      <span class="pg-off" aria-hidden="true">&lsaquo;</span>
    @else
      <a href="{{ $paginator->previousPageUrl() }}" rel="prev" aria-label="Halaman sebelumnya">&lsaquo;</a>
    @endif
    @foreach ($paginator->getUrlRange(max(1, $paginator->currentPage() - 2), min($paginator->lastPage(), $paginator->currentPage() + 2)) as $page => $url)
      <a href="{{ $url }}" @if ($page === $paginator->currentPage()) aria-current="page" @endif>{{ $page }}</a>
    @endforeach
    @if ($paginator->hasMorePages())
      <a href="{{ $paginator->nextPageUrl() }}" rel="next" aria-label="Halaman berikutnya">&rsaquo;</a>
    @else
      <span class="pg-off" aria-hidden="true">&rsaquo;</span>
    @endif
  </nav>
@endif
