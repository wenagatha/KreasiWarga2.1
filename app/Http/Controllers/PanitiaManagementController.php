<?php

namespace App\Http\Controllers;

use App\Models\Rt;
use App\Models\User;
use App\Support\ActivityLog;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\View\View;

class PanitiaManagementController extends Controller
{
    public function index(): View
    {
        return view('panitia.staff.index', [
            'panitias' => User::query()
                ->with('rt')
                ->where('role', User::ROLE_PANITIA)
                ->orderBy('name')
                ->paginate(15),
        ]);
    }

    public function create(): View
    {
        return view('panitia.staff.create', [
            'rts' => Rt::query()->where('aktif', true)->orderBy('nama')->get(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $request->merge([
            'email' => mb_strtolower(trim((string) $request->input('email'))),
            'rt_baru_kode' => mb_strtoupper(trim((string) $request->input('rt_baru_kode'))),
        ]);

        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:120', Rule::unique('users', 'email')],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);
        $rtData = $this->validateRtSelection($request);

        $panitia = DB::transaction(function () use ($data, $rtData): User {
            $rt = $rtData['rt_id'] === 'custom'
                ? Rt::create([
                    'nama' => $this->rtNameFromCode($rtData['rt_baru_kode']),
                    'kode' => $rtData['rt_baru_kode'],
                    'aktif' => true,
                ])
                : Rt::findOrFail($rtData['rt_id']);

            return User::create([
                'name' => trim($data['name']),
                'email' => $data['email'],
                'password' => $data['password'],
                'role' => User::ROLE_PANITIA,
                'rt_id' => $rt->id,
                'aktif' => true,
            ]);
        });

        ActivityLog::record(
            Auth::user(),
            'tambah_panitia',
            'Menambahkan panitia '.$panitia->name.' untuk '.$panitia->rt->nama.'.',
        );

        return redirect()->route('panitia.staff.index')->with('success', 'Akun panitia berhasil ditambahkan.');
    }

    public function edit(User $panitia): View
    {
        $this->ensurePanitiaAccount($panitia);

        return view('panitia.staff.edit', [
            'panitia' => $panitia,
            'rts' => Rt::query()
                ->where('aktif', true)
                ->when($panitia->rt_id, fn ($query) => $query->orWhere('id', $panitia->rt_id))
                ->orderBy('nama')
                ->get(),
        ]);
    }

    public function update(Request $request, User $panitia): RedirectResponse
    {
        $this->ensurePanitiaAccount($panitia);
        $request->merge([
            'email' => mb_strtolower(trim((string) $request->input('email'))),
            'rt_baru_kode' => mb_strtoupper(trim((string) $request->input('rt_baru_kode'))),
        ]);

        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => [
                'required',
                'email',
                'max:120',
                Rule::unique('users', 'email')->ignore($panitia->id),
            ],
        ]);
        $rtData = $this->validateRtSelection($request, $panitia);

        DB::transaction(function () use ($data, $panitia, $rtData): void {
            $rt = $rtData['rt_id'] === 'custom'
                ? Rt::create([
                    'nama' => $this->rtNameFromCode($rtData['rt_baru_kode']),
                    'kode' => $rtData['rt_baru_kode'],
                    'aktif' => true,
                ])
                : Rt::findOrFail($rtData['rt_id']);

            $panitia->update([
                'name' => trim($data['name']),
                'email' => $data['email'],
                'rt_id' => $rt->id,
            ]);
        });

        ActivityLog::record(
            Auth::user(),
            'ubah_panitia',
            'Memperbarui akun panitia '.$panitia->name.'.',
        );

        return redirect()->route('panitia.staff.index')->with('success', 'Data panitia berhasil diperbarui.');
    }

    public function toggleStatus(User $panitia): RedirectResponse
    {
        $this->ensurePanitiaAccount($panitia);
        $panitia->update(['aktif' => ! $panitia->aktif]);

        ActivityLog::record(
            Auth::user(),
            'ubah_status_panitia',
            ($panitia->aktif ? 'Mengaktifkan' : 'Menonaktifkan').' akun panitia '.$panitia->name.'.',
        );

        $message = $panitia->aktif
            ? 'Akun panitia berhasil diaktifkan.'
            : 'Akun panitia berhasil dinonaktifkan.';

        return redirect()->route('panitia.staff.index')->with('success', $message);
    }

    private function ensurePanitiaAccount(User $panitia): void
    {
        abort_unless($panitia->role === User::ROLE_PANITIA, 404);
    }

    private function rtNameFromCode(string $code): string
    {
        return str_starts_with(mb_strtolower($code), 'rt') ? $code : 'RT '.$code;
    }

    private function validateRtSelection(Request $request, ?User $panitia = null): array
    {
        $rtIdRules = ['required'];

        if ($request->input('rt_id') === 'custom') {
            $rtIdRules[] = Rule::in(['custom']);
        } else {
            $rtIdRules[] = 'integer';
            $rtIdRules[] = Rule::exists('rts', 'id')->where(function ($query) use ($panitia): void {
                $query->where('aktif', true);

                if ($panitia?->rt_id !== null) {
                    $query->orWhere('id', $panitia->rt_id);
                }
            });
        }

        return $request->validate([
            'rt_id' => $rtIdRules,
            'rt_baru_kode' => [
                'exclude_unless:rt_id,custom',
                'required',
                'string',
                'max:20',
                Rule::unique('rts', 'kode'),
            ],
        ]);
    }
}
