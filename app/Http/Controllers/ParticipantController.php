<?php

namespace App\Http\Controllers;

use App\Jobs\CheckPosterWithDetector;
use App\Models\Karya;
use App\Models\Lomba;
use App\Models\Pengumuman;
use App\Support\ActivityLog;
use App\Support\BerkasStorage;
use App\Support\LombaStatus;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Illuminate\View\View;

class ParticipantController extends Controller
{
    public function dashboard(): View
    {
        $user = Auth::user();
        $storedCompetitions = Lomba::tampil()
            ->untukRt($user->rt_id)
            ->with('rts')
            ->withCount('karya')
            ->take(3)
            ->get()
            ->map(function (Lomba $lomba): array {
                $data = $lomba->toKompetisi();

                return [
                    ...$data,
                    ...LombaStatus::resolve($data),
                    'peserta' => $lomba->karya_count,
                ];
            })
            ->all();

        if ($storedCompetitions !== []) {
            $competitions = array_values($storedCompetitions);
        } else {
            $lomba = config('kreasiwarga.lomba');
            $competitions = [
                [
                    ...$lomba,
                    ...LombaStatus::resolve($lomba),
                    'peserta' => Karya::count(),
                ],
            ];
        }

        return view('participant.dashboard', [
            'user' => $user,
            'work' => $user->karya()->latest()->first(),
            'notifications' => $user->notifikasi()->latest()->limit(4)->get(),
            'history' => $user->riwayat()->latest()->limit(5)->get(),
            'announcements' => Pengumuman::where('dipublikasi', true)
                ->orderByDesc('disematkan')
                ->latest()
                ->limit(3)
                ->get(),
            'showNotificationPopover' => true,
            'showNotificationPopover' => true,
            'competitions' => $competitions,
        ]);
    }

    public function showUpload(): View
    {
        $user = Auth::user();
        $lomba = Lomba::tampil()
            ->untukRt($user->rt_id)
            ->with('rts')
            ->where('slug', config('kreasiwarga.lomba.slug'))
            ->first();

        if (! $lomba) {
            $lomba = Lomba::tampil()
                ->untukRt($user->rt_id)
                ->with('rts')
                ->first();
        }

        $workQuery = $user->karya();
        if ($lomba) {
            $workQuery->where('lomba_id', $lomba->id);
        } else {
            $workQuery->whereNull('lomba_id');
        }

        return view('participant.upload', [
            'work' => $workQuery->latest()->first(),
            'lomba' => $lomba?->toKompetisi() ?? config('kreasiwarga.lomba'),
            'lombaId' => $lomba?->id,
        ]);
    }

    public function showRegistration(string $competition): View
    {
        $user = Auth::user();
        $lomba = Lomba::tampil()
            ->untukRt($user->rt_id)
            ->with('rts')
            ->where('slug', $competition)
            ->first();

        $competitionData = $lomba?->toKompetisi()
            ?? collect(config('kreasiwarga.pilihan'))->firstWhere('slug', $competition);
        abort_unless($competitionData, 404);

        $workQuery = $user->karya();
        if ($lomba) {
            $workQuery->where('lomba_id', $lomba->id);
        } else {
            $workQuery->whereNull('lomba_id');
        }

        return view('participant.upload', [
            'work' => $workQuery->latest()->first(),
            'lomba' => $competitionData,
            'lombaId' => $lomba?->id,
        ]);
    }

    public function upload(Request $request, BerkasStorage $storage): RedirectResponse
    {
        $user = Auth::user();
        $availableCompetitions = Lomba::tampil()->untukRt($user->rt_id);
        $rules = [
            'nama_peserta' => ['required', 'string', 'max:120'],
            'judul' => ['required', 'string', 'max:200'],
            'deskripsi' => ['required', 'string', 'max:2000'],
            'poster' => ['required', 'file', 'mimes:jpg,jpeg,png', 'max:10240'],
            'lomba_id' => ['nullable', 'integer', Rule::exists('lombas', 'id')],
        ];

        if ((clone $availableCompetitions)->exists()) {
            $rules['lomba_id'] = ['required', 'integer', Rule::exists('lombas', 'id')];
        }

        $data = $request->validate($rules);

        $lomba = null;
        if (isset($data['lomba_id'])) {
            $lomba = (clone $availableCompetitions)->whereKey($data['lomba_id'])->first();
            if (! $lomba) {
                return back()
                    ->withErrors(['lomba_id' => 'Lomba tidak tersedia untuk RT Anda.'])
                    ->withInput();
            }
        }

        $workQuery = $user->karya();
        if ($lomba) {
            $workQuery->where('lomba_id', $lomba->id);
        } else {
            $workQuery->whereNull('lomba_id');
        }

        $work = $workQuery->first();
        abort_if($work && $work->status !== Karya::STATUS_MENUNGGU, 403);

        $relativePath = $storage->store($data['poster'], 'poster');
        $attributes = [
            'lomba_id' => $lomba?->id,
            'nama_peserta' => trim($data['nama_peserta']),
            'judul' => trim($data['judul']),
            'deskripsi' => trim($data['deskripsi']),
            'file_poster' => $relativePath,
            'status' => Karya::STATUS_MENUNGGU,
            'catatan_panitia' => null,
            'ai_skor' => null,
            'ai_jejak' => '',
            'ai_status' => 'menunggu',
            'perlu_cek_ai' => false,
            'is_kandidat' => false,
            'peringkat' => null,
            'diumumkan_pada' => null,
        ];

        if ($work) {
            $oldPath = $work->file_poster;
            $work->update($attributes);
            $storage->delete($oldPath);
        } else {
            $work = $user->karya()->create($attributes);
        }

        ActivityLog::record($user, 'upload_karya', 'Mengunggah atau memperbarui karya.');
        CheckPosterWithDetector::dispatch($work->id, $relativePath);

        return redirect()->route('beranda')->with('success', 'Karya berhasil dikirim.');
    }

    public function notifications(): View
    {
        return view('participant.notifications', [
            'notifications' => Auth::user()->notifikasi()->latest()->paginate(10),
        ]);
    }

    public function markNotificationsRead(): RedirectResponse
    {
        Auth::user()->notifikasi()->where('dibaca', false)->update(['dibaca' => true]);

        return redirect()->route('participant.notifications')->with('success', 'Semua notifikasi ditandai sudah dibaca.');
    }

    public function history(): View
    {
        return view('participant.history', [
            'user' => Auth::user(),
            'history' => Auth::user()->riwayat()->latest()->paginate(10),
        ]);
    }

    public function showProfile(): View
    {
        return view('participant.profile', ['user' => Auth::user()->loadCount('karya')]);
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

        ActivityLog::record($user, 'ubah_profil', 'Memperbarui profil.');

        return redirect()->route('participant.profile')->with('success', 'Profil berhasil diperbarui.');
    }

    public function updatePassword(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'password_lama' => ['required', 'string'],
            'password_baru' => ['required', 'string', 'min:8', 'confirmed'],
        ]);

        $user = Auth::user();
        if (! Hash::check($data['password_lama'], $user->password)) {
            return back()->withErrors(['password_lama' => 'Kata sandi lama salah.']);
        }

        $user->update(['password' => $data['password_baru']]);
        ActivityLog::record($user, 'ubah_profil', 'Mengubah kata sandi.');

        return redirect()->route('participant.profile')->with('success', 'Kata sandi berhasil diperbarui.');
    }
}
