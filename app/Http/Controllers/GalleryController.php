<?php

namespace App\Http\Controllers;

use App\Models\Karya;
use Illuminate\Http\Request;
use Illuminate\View\View;

class GalleryController extends Controller
{
    public function index(Request $request): View
    {
        return view('public.gallery.index', [
            'works' => Karya::with('user')
                ->where('status', Karya::STATUS_DIVERIFIKASI)
                ->latest()
                ->paginate(12)
                ->withQueryString(),
        ]);
    }

    public function show(Karya $karya): View
    {
        abort_unless($karya->status === Karya::STATUS_DIVERIFIKASI, 404);

        return view('public.gallery.show', [
            'work' => $karya->load('user'),
        ]);
    }
}
