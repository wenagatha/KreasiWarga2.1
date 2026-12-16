<?php

namespace App\Http\Controllers;

use App\Models\Karya;
use App\Models\Lomba;
use App\Models\Pengumuman;
use App\Models\User;
use App\Support\BerkasStorage;
use App\Support\LombaStatus;
use Illuminate\Support\Facades\Auth;
use Illuminate\View\View;
use Symfony\Component\HttpFoundation\StreamedResponse;

class PublicController extends Controller
{
    public function landing(): View
    {
        $participantCount = Karya::count();
        $storedCompetitions = Lomba::tampil()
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
            });
        $competitions = $storedCompetitions->isNotEmpty()
            ? $storedCompetitions->all()
            : collect(config('kreasiwarga.pilihan'))
                ->map(fn (array $lomba): array => [
                    ...$lomba,
                    ...LombaStatus::resolve($lomba),
                    'peserta' => $participantCount,
                ])
                ->take(3)
                ->all();

        return view('public.landing', [
            'works' => Karya::where('status', Karya::STATUS_DIVERIFIKASI)->latest()->limit(3)->get(),
            'announcements' => Pengumuman::where('dipublikasi', true)->latest()->limit(3)->get(),
            'lomba' => $competitions[0] ?? config('kreasiwarga.lomba'),
            'competitions' => $competitions,
            'stats' => [
                'participants' => User::where('role', User::ROLE_PESERTA)->count(),
                'works' => Karya::count(),
            ],
        ]);
    }

    public function lombaCover(Lomba $lomba, BerkasStorage $storage): StreamedResponse
    {
        abort_unless($lomba->gambar, 404);

        return $storage->stream($lomba->gambar);
    }

    public function winners(): View
    {
        return view('public.winners', [
            'winners' => Karya::with('user')
                ->whereNotNull('peringkat')
                ->whereNotNull('diumumkan_pada')
                ->orderBy('peringkat')
                ->get(),
        ]);
    }

    public function poster(Karya $karya, BerkasStorage $storage): StreamedResponse
    {
        $user = Auth::user();
        abort_unless(
            $karya->status === Karya::STATUS_DIVERIFIKASI
                || ($user && ($user->id === $karya->user_id || $user->hasPanitiaAccess())),
            404,
        );

        return $storage->stream($karya->file_poster);
    }

    public function profilePhoto(User $user, BerkasStorage $storage): StreamedResponse
    {
        abort_unless($user->foto_profil, 404);

        return $storage->stream($user->foto_profil);
    }
}
