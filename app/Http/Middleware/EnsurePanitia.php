<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

class EnsurePanitia
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = Auth::user();

        if ($user && ! $user->aktif) {
            Auth::logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();

            return redirect()->route('login')->withErrors([
                'email' => 'Akun ini sudah dinonaktifkan.',
            ]);
        }

        if ($user?->hasPanitiaAccess()) {
            return $next($request);
        }

        if ($user?->isPeserta()) {
            return redirect()->route('beranda');
        }

        if ($request->isMethod('GET')) {
            return redirect()->route('login', ['next' => $request->getRequestUri()]);
        }

        return redirect()->route('login');
    }
}
