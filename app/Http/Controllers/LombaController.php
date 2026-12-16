<?php

namespace App\Http\Controllers;

use App\Models\Lomba;
use App\Models\Rt;
use App\Support\BerkasStorage;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\View\View;

class LombaController extends Controller
{
    public function index(): View
    {
        return view('panitia.lomba.index', [
            'lombas' => Lomba::with(['pembuat', 'rts'])
                ->withCount('karya')
                ->latest()
                ->get(),
        ]);
    }

    public function create(): View
    {
        return view('panitia.lomba.create', [
            'rts' => $this->availableRts(),
        ]);
    }

    public function store(Request $request, BerkasStorage $storage): RedirectResponse
    {
        $validated = $this->validateLomba($request);
        $coverPath = $this->storeCover($request, $storage);

        DB::transaction(function () use ($validated, $coverPath): void {
            $lomba = Lomba::create([
                'slug' => Str::slug($validated['nama']).'-'.Str::lower(Str::random(6)),
                'nama' => $validated['nama'],
                'tagline' => $validated['tagline'] ?? null,
                'deskripsi' => $validated['deskripsi'] ?? null,
                'kategori' => $validated['kategori'] ?? null,
                'gambar' => $coverPath,
                'buka_pendaftaran' => $validated['buka_pendaftaran'] ?? null,
                'batas_pendaftaran' => $validated['batas_pendaftaran'],
                'cakupan' => $validated['cakupan'],
                'ketentuan' => $validated['ketentuan'] ?? [],
                'status' => $validated['status'],
                'dibuat_oleh' => Auth::id(),
            ]);

            $lomba->rts()->sync(
                $validated['cakupan'] === 'rt'
                    ? [$validated['rt_id']]
                    : []
            );
        });

        return redirect()
            ->route('panitia.lomba.index')
            ->with('success', 'Lomba berhasil ditambahkan.');
    }

    public function edit(Lomba $lomba): View
    {
        $this->authorizeOwner($lomba);

        return view('panitia.lomba.edit', [
            'lomba' => $lomba->load('rts'),
            'rts' => $this->availableRts(),
        ]);
    }

    public function update(Request $request, Lomba $lomba, BerkasStorage $storage): RedirectResponse
    {
        $this->authorizeOwner($lomba);

        $validated = $this->validateLomba($request);
        $oldCoverPath = $lomba->gambar;
        $coverPath = $this->storeCover($request, $storage);

        DB::transaction(function () use ($validated, $lomba, $coverPath): void {
            $lomba->update([
                'nama' => $validated['nama'],
                // DIHAPUS: baris 'slug' => ... (lihat catatan di bawah)
                'tagline' => $validated['tagline'] ?? null,
                'deskripsi' => $validated['deskripsi'] ?? null,
                'kategori' => $validated['kategori'] ?? null,
                'gambar' => $coverPath ?? $lomba->gambar,
                'buka_pendaftaran' => $validated['buka_pendaftaran'] ?? null,
                'batas_pendaftaran' => $validated['batas_pendaftaran'],
                'cakupan' => $validated['cakupan'],
                'ketentuan' => $validated['ketentuan'] ?? [],
                'status' => $validated['status'],
            ]);

            $lomba->rts()->sync(
                $validated['cakupan'] === 'rt'
                    ? [$validated['rt_id']]
                    : []
            );
        });

        if ($coverPath !== null) {
            $this->deleteCover($oldCoverPath, $storage);
        }

        return redirect()
            ->route('panitia.lomba.index')
            ->with('success', 'Lomba berhasil diperbarui.');
    }

    public function destroy(Lomba $lomba, BerkasStorage $storage): RedirectResponse
    {
        $this->authorizeOwner($lomba);

        if ($lomba->karya()->exists()) {
            return back()->with(
                'error',
                'Lomba tidak dapat dihapus karena sudah memiliki karya peserta.'
            );
        }

        $coverPath = $lomba->gambar;
        $lomba->delete();
        $this->deleteCover($coverPath, $storage);

        return redirect()
            ->route('panitia.lomba.index')
            ->with('success', 'Lomba berhasil dihapus.');
    }

    private function authorizeOwner(Lomba $lomba): void
    {
        abort_unless(
            $lomba->dibuat_oleh === Auth::id(),
            403,
            'Lu hanya dapat mengubah lomba yang lu buat sendiri.'
        );
    }

    private function validateLomba(Request $request): array
    {
        $request->merge([
            'ketentuan' => collect(
                preg_split('/\r\n|\r|\n/', $request->input('ketentuan_text', ''))
            )
                ->map(fn ($item) => trim($item))
                ->filter()
                ->values()
                ->all(),
        ]);

        $rtIdRules = [
            'exclude_unless:cakupan,rt',
            'required',
            'integer',
            Rule::exists('rts', 'id')->where('aktif', true),
        ];
        if (! Auth::user()->isRw()) {
            $rtIdRules[] = Rule::in([Auth::user()->rt_id]);
        }

        return $request->validate([
            'nama' => ['required', 'string', 'max:200'],
            'tagline' => ['nullable', 'string', 'max:255'],
            'deskripsi' => ['nullable', 'string'],
            'kategori' => ['nullable', 'string', 'max:100'],
            'gambar' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
            'buka_pendaftaran' => ['nullable', 'date'],
            'batas_pendaftaran' => ['required', 'date', 'after_or_equal:buka_pendaftaran'],
            'cakupan' => ['required', 'in:semua,rt'],
            'rt_id' => $rtIdRules,
            'ketentuan' => ['nullable', 'array'],
            'ketentuan.*' => ['string', 'max:1000'],
            'status' => ['required', 'in:aktif,draft,selesai'],
        ]);
    }

    private function availableRts(): Collection
    {
        $query = Rt::query()->where('aktif', true);

        if (! Auth::user()->isRw()) {
            $query->whereKey(Auth::user()->rt_id);
        }

        return $query->orderBy('nama')->get();
    }

    private function storeCover(Request $request, BerkasStorage $storage): ?string
    {
        if (! $request->hasFile('gambar')) {
            return null;
        }

        return $storage->store($request->file('gambar'), 'cover');
    }

    private function deleteCover(?string $gambar, BerkasStorage $storage): void
    {
        if (! is_string($gambar) || $gambar === '') {
            return;
        }

        // File cover baru yang tersimpan di Supabase Storage.
        if (preg_match('#^cover/[a-f0-9]{32}\.(jpg|jpeg|png|webp)$#i', $gambar)) {
            $storage->delete($gambar);

            return;
        }

        // File cover lama yang masih tersimpan di disk lokal.
        if (preg_match('#^storage/lomba-covers/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$#i', $gambar)) {
            Storage::disk('public')
                ->delete(substr($gambar, strlen('storage/')));
        }
    }
}
