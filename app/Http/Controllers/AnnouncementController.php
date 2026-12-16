<?php

namespace App\Http\Controllers;

use App\Models\Pengumuman;
use Illuminate\Http\Request;
use Illuminate\View\View;

class AnnouncementController extends Controller
{
    public function index(Request $request): View
    {
        $categories = [
            'umum' => 'Umum',
            'jadwal' => 'Jadwal',
            'hasil' => 'Hasil lomba',
        ];
        $category = array_key_exists((string) $request->query('kategori'), $categories)
            ? (string) $request->query('kategori')
            : null;

        return view('public.announcements', [
            'announcements' => Pengumuman::where('dipublikasi', true)
                ->when($category, fn ($query) => $query->where('kategori', $category))
                ->orderByDesc('disematkan')
                ->latest()
                ->paginate(10)
                ->withQueryString(),
            'category' => $category,
            'categories' => $categories,
            'categoryCounts' => Pengumuman::where('dipublikasi', true)
                ->selectRaw('kategori, count(*) as total')
                ->groupBy('kategori')
                ->pluck('total', 'kategori'),
        ]);
    }
}
