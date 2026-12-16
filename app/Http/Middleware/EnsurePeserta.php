<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

class EnsurePeserta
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

        if ($user?->isPeserta()) {
            return $next($request);
        }

        if ($user?->hasPanitiaAccess()) {
            return redirect()->route('panitia.dashboard');
        }

        if ($request->isMethod('GET')) {
            return redirect()->route('login', ['next' => $request->getRequestUri()]);
        }

        return redirect()->route('login');
    }
}
