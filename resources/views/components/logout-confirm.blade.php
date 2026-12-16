<div class="side-foot">
  <button type="button" class="btn btn-danger side-foot-btn" data-logout-open>
    Keluar <x-icon name="logout" />
  </button>

  <dialog class="confirm-dialog" data-logout-dialog aria-labelledby="logout-title" aria-describedby="logout-desc">
    <form method="post" action="{{ route('logout') }}">
      @csrf
      <div class="confirm-body">
        <h2 id="logout-title">Keluar dari akun?</h2>
        <p id="logout-desc">Apakah Anda yakin ingin keluar?</p>
        <div class="confirm-actions">
          <button type="button" class="btn btn-secondary" data-logout-cancel>Batal</button>
          <button type="submit" class="btn confirm-yes">Ya, keluar</button>
        </div>
      </div>
    </form>
  </dialog>
</div>