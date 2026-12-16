<?php

namespace App\Http\Controllers;

use App\Jobs\CheckPosterWithDetector;
use App\Models\Karya;
use App\Models\Notifikasi;
use App\Models\Pengumuman;
use App\Models\Riwayat;
use App\Models\User;
use App\Support\ActivityLog;
use App\Support\BerkasStorage;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\View\View;

class PanitiaController extends Controller
{
    public function dashboard(Request $request): View
    {
        $statusCounts = collect(Karya::STATUSES)->mapWithKeys(
            fn (string $status): array => [$status => Karya::where('status', $status)->count()],
        );
        $status = in_array($request->query('status'), Karya::STATUSES, true)
            ? (string) $request->query('status')
            : null;
        $search = trim((string) $request->query('q', ''));
        $works = Karya::with('user')
            ->when($status, fn ($query) => $query->where('status', $status))
            ->when($search, function ($query) use ($search): void {
                $query->where(function ($query) use ($search): void {
                    $query->where('nama_peserta', 'like', '%'.$search.'%')
                        ->orWhere('judul', 'like', '%'.$search.'%');
                });
            })
            ->latest()
            ->paginate(8)
            ->withQueryString();
        $uploadCounts = Karya::where('created_at', '>=', now()->subDays(13)->startOfDay())
            ->get(['created_at'])
            ->groupBy(fn (Karya $karya): string => $karya->created_at->toDateString())
            ->map->count();
        $dailyUploads = collect(range(13, 0, -1))->map(function (int $daysAgo) use ($uploadCounts): array {
            $date = now()->subDays($daysAgo)->startOfDay();

            return [
                'label' => $date->translatedFormat('j M'),
                'count' => (int) $uploadCounts->get($date->toDateString(), 0),
            ];
        });

        return view('panitia.dashboard', [
            'statusCounts' => $statusCounts,
            'participantCount' => User::where('role', User::ROLE_PESERTA)->count(),
            'workCount' => Karya::count(),
            'candidateCount' => Karya::where('is_kandidat', true)->count(),
            'winnerCount' => Karya::whereNotNull('peringkat')->count(),
            'aiCount' => Karya::where('perlu_cek_ai', true)->count(),
            'recentHistory' => Riwayat::with('user')->latest()->limit(8)->get(),
            'works' => $works,
            'statuses' => Karya::STATUSES,
            'selectedStatus' => $status,
            'search' => $search,
            'dailyUploads' => $dailyUploads,
        ]);
    }

    public function karyaIndex(Request $request): View
    {
        $status = in_array($request->query('status'), Karya::STATUSES, true)
            ? (string) $request->query('status')
            : null;
        $search = trim((string) $request->query('q', ''));

        $works = Karya::with('user')
            ->when($status, fn ($query) => $query->where('status', $status))
            ->when($search, function ($query) use ($search): void {
                $query->where(function ($query) use ($search): void {
                    $query->where('nama_peserta', 'like', '%'.$search.'%')
                        ->orWhere('judul', 'like', '%'.$search.'%');
                });
            })
            ->latest()
            ->paginate(12)
            ->withQueryString();

        return view('panitia.karya.index', [
            'works' => $works,
            'statuses' => Karya::STATUSES,
            'selectedStatus' => $status,
            'search' => $search,
        ]);
    }

    public function karyaShow(Karya $karya): View
    {
        if ($karya->status === Karya::STATUS_MENUNGGU) {
            $karya->update(['status' => Karya::STATUS_DITINJAU]);
            $karya->user->notifikasi()->create([
                'pesan' => 'Karyamu sedang ditinjau oleh panitia.',
            ]);
            ActivityLog::record(
                Auth::user(),
                'ubah_status',
                'Mengubah status karya '.$karya->judul.' menjadi '.Karya::STATUS_DITINJAU.'.',
            );
        }

        return view('panitia.karya.show', [
            'work' => $karya->load('user'),
            'statuses' => Karya::STATUSES,
        ]);
    }

    public function updateStatus(Request $request, Karya $karya): RedirectResponse
    {
        $data = $request->validate([
            'status' => ['required', 'in:'.implode(',', Karya::STATUSES)],
            'catatan_panitia' => ['nullable', 'string', 'max:255'],
        ]);

        $karya->update([
            'status' => $data['status'],
            'catatan_panitia' => trim((string) ($data['catatan_panitia'] ?? '')),
        ]);

        if ($data['status'] !== Karya::STATUS_DIVERIFIKASI) {
            $karya->update([
                'is_kandidat' => false,
                'peringkat' => null,
                'diumumkan_pada' => null,
            ]);
        }

        if (in_array($data['status'], [Karya::STATUS_DIVERIFIKASI, Karya::STATUS_DITOLAK], true)) {
            $message = $data['status'] === Karya::STATUS_DIVERIFIKASI
                ? 'Karyamu telah diverifikasi.'
                : 'Karyamu ditolak.';
            if (filled($data['catatan_panitia'] ?? null)) {
                $message .= ' Catatan panitia: '.$data['catatan_panitia'];
            }
            $karya->user->notifikasi()->create(['pesan' => $message]);
        }

        ActivityLog::record(
            Auth::user(),
            'ubah_status',
            'Mengubah status karya '.$karya->judul.' menjadi '.$data['status'].'.',
        );

        return redirect()->route('panitia.karya.show', $karya)
            ->with('success', 'Status karya berhasil diperbarui.');
    }

    public function detectorIndex(): View
    {
        return view('panitia.detector', [
            'works' => Karya::orderByDesc('ai_skor')->latest()->paginate(12),
        ]);
    }

    public function retryDetection(Karya $karya, BerkasStorage $storage): RedirectResponse
    {
        abort_unless(
            $karya->perlu_cek_ai && in_array($karya->ai_status, ['gagal', 'dilewati'], true),
            404,
        );

        $karya->update(['ai_status' => 'menunggu']);
        CheckPosterWithDetector::dispatch($karya->id, $karya->file_poster);
        ActivityLog::record(Auth::user(), 'cek_ai_ulang', 'Mengulang AI Detector untuk '.$karya->judul.'.');

        return redirect()->route('panitia.detector.index')->with('success', 'Pemeriksaan AI dijadwalkan ulang.');
    }

    public function candidates(): View
    {
        return view('panitia.candidates', [
            'works' => Karya::with('user')
                ->where('status', Karya::STATUS_DIVERIFIKASI)
                ->latest()
                ->paginate(12),
            'candidateCount' => Karya::where('is_kandidat', true)->count(),
        ]);
    }

    public function toggleCandidate(Karya $karya): RedirectResponse
    {
        abort_unless($karya->status === Karya::STATUS_DIVERIFIKASI, 404);
        if ($karya->peringkat !== null) {
            return back()->withErrors(['kandidat' => 'Kandidat pemenang tidak dapat dilepas.']);
        }

        if (! $karya->is_kandidat && Karya::where('is_kandidat', true)->count() >= 10) {
            return back()->withErrors(['kandidat' => 'Kandidat maksimal 10 karya.']);
        }

        $karya->update(['is_kandidat' => ! $karya->is_kandidat]);
        ActivityLog::record(
            Auth::user(),
            'pilih_kandidat',
            ($karya->is_kandidat ? 'Memilih' : 'Melepas').' kandidat '.$karya->judul.'.',
        );

        return back()->with('success', 'Pilihan kandidat diperbarui.');
    }

    public function winners(): View
    {
        return view('panitia.winners', [
            'candidates' => Karya::with('user')
                ->where('status', Karya::STATUS_DIVERIFIKASI)
                ->where('is_kandidat', true)
                ->latest()
                ->get(),
            'winners' => Karya::with('user')
                ->whereNotNull('peringkat')
                ->orderBy('peringkat')
                ->get(),
        ]);
    }

    public function saveWinners(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'peringkat' => ['required', 'array', 'size:3'],
            'peringkat.*' => ['required', 'integer', 'distinct'],
        ]);
        $ids = array_values($data['peringkat']);

        if (count(array_unique($ids)) !== 3) {
            return back()->withErrors(['peringkat' => 'Pilih tepat 3 karya yang berbeda.']);
        }

        $candidateIds = Karya::whereIn('id', $ids)
            ->where('status', Karya::STATUS_DIVERIFIKASI)
            ->where('is_kandidat', true)
            ->pluck('id')
            ->all();
        if (count($candidateIds) !== 3) {
            return back()->withErrors(['peringkat' => 'Semua pilihan harus berasal dari kandidat yang diverifikasi.']);
        }

        DB::transaction(function () use ($ids): void {
            Karya::whereNotNull('peringkat')->update([
                'peringkat' => null,
                'diumumkan_pada' => null,
            ]);
            foreach ($ids as $rank => $id) {
                Karya::findOrFail($id)->update(['peringkat' => $rank + 1]);
            }
        });

        ActivityLog::record(Auth::user(), 'pilih_pemenang', 'Memilih tiga pemenang.');

        return redirect()->route('panitia.winners.index')->with('success', 'Pemenang berhasil dipilih.');
    }

    public function publishWinners(): RedirectResponse
    {
        $winners = Karya::with('user')
            ->where('status', Karya::STATUS_DIVERIFIKASI)
            ->where('is_kandidat', true)
            ->whereIn('peringkat', [1, 2, 3])
            ->orderBy('peringkat')
            ->get();

        if ($winners->count() !== 3 || $winners->pluck('peringkat')->sort()->values()->all() !== [1, 2, 3]) {
            return back()->withErrors(['pemenang' => 'Pilih tepat 3 pemenang dengan peringkat 1, 2, dan 3.']);
        }

        DB::transaction(function () use ($winners): void {
            $publishedAt = now();
            foreach ($winners as $winner) {
                $winner->update(['diumumkan_pada' => $publishedAt]);
                $winner->user->notifikasi()->create([
                    'pesan' => 'Selamat! Karyamu meraih peringkat '.$winner->peringkat.'.',
                ]);
            }

            Pengumuman::create([
                'judul' => 'Pemenang KreasiWarga',
                'isi' => 'Tiga pemenang lomba telah diumumkan. Lihat halaman Pemenang untuk detailnya.',
                'kategori' => 'hasil',
                'dipublikasi' => true,
                'penulis' => 'Panitia',
            ]);
        });

        ActivityLog::record(Auth::user(), 'publikasi_pemenang', 'Memublikasikan tiga pemenang.');

        return redirect()->route('panitia.winners.index')->with('success', 'Pemenang berhasil dipublikasikan.');
    }

    public function announcements(): View
    {
        return view('panitia.announcements', [
            'announcements' => Pengumuman::latest()->paginate(10),
        ]);
    }

    public function storeAnnouncement(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'judul' => ['required', 'string', 'max:200'],
            'isi' => ['required', 'string', 'max:4000'],
            'kategori' => ['required', 'in:umum,jadwal,hasil'],
            'dipublikasi' => ['nullable', 'boolean'],
            'disematkan' => ['nullable', 'boolean'],
        ]);
        Pengumuman::create([
            ...$data,
            'dipublikasi' => $request->boolean('dipublikasi'),
            'disematkan' => $request->boolean('disematkan'),
            'penulis' => 'Panitia',
        ]);

        return redirect()->route('panitia.announcements.index')->with('success', 'Pengumuman disimpan.');
    }

    public function updateAnnouncement(Request $request, Pengumuman $announcement): RedirectResponse
    {
        $data = $request->validate([
            'judul' => ['required', 'string', 'max:200'],
            'isi' => ['required', 'string', 'max:4000'],
            'kategori' => ['required', 'in:umum,jadwal,hasil'],
            'dipublikasi' => ['nullable', 'boolean'],
            'disematkan' => ['nullable', 'boolean'],
        ]);
        $announcement->update([
            ...$data,
            'dipublikasi' => $request->boolean('dipublikasi'),
            'disematkan' => $request->boolean('disematkan'),
        ]);

        return redirect()->route('panitia.announcements.index')->with('success', 'Pengumuman diperbarui.');
    }

    public function deleteAnnouncement(Pengumuman $announcement): RedirectResponse
    {
        $announcement->delete();

        return redirect()->route('panitia.announcements.index')->with('success', 'Pengumuman dihapus.');
    }

    public function notifications(): View
    {
        return view('panitia.notifications', [
            'notifications' => Notifikasi::with('user')->latest()->paginate(12),
        ]);
    }

    public function history(): View
    {
        return view('panitia.history', [
            'history' => Riwayat::with('user')->latest()->paginate(12),
        ]);
    }

    public function showProfile(): View
    {
        return view('panitia.profile', ['user' => Auth::user()]);
    }

    public function updateProfile(Request $request, BerkasStorage $storage): RedirectResponse
    {
        $user = Auth::user();
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:120', 'unique:users,email,'.$user->id],
            'foto' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
        ]);
        $attributes = [
            'name' => trim($data['name']),
            'email' => mb_strtolower(trim($data['email'])),
        ];
        if ($request->hasFile('foto')) {
            $oldPhoto = $user->foto_profil;
            $attributes['foto_profil'] = $storage->store($data['foto'], 'foto');
            $user->update($attributes);
            if ($oldPhoto) {
                $storage->delete($oldPhoto);
            }
        } else {
            $user->update($attributes);
        }

        ActivityLog::record($user, 'ubah_profil', 'Memperbarui profil panitia.');

        return redirect()->route('panitia.profile')->with('success', 'Profil diperbarui.');
    }
}
