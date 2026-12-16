<?php

use App\Http\Controllers\AnnouncementController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\GalleryController;
use App\Http\Controllers\LombaController;
use App\Http\Controllers\PanitiaController;
use App\Http\Controllers\PanitiaManagementController;
use App\Http\Controllers\ParticipantController;
use App\Http\Controllers\PublicController;
use App\Http\Middleware\EnsureRw;
use Illuminate\Support\Facades\Route;

Route::get('/', [PublicController::class, 'landing'])->name('home');
Route::get('/galeri', [GalleryController::class, 'index'])->name('gallery.index');
Route::get('/galeri/{karya}', [GalleryController::class, 'show'])->name('gallery.show');
Route::get('/pemenang', [PublicController::class, 'winners'])->name('winners.index');
Route::get('/pengumuman', [AnnouncementController::class, 'index'])->name('announcements.index');
Route::get('/karya/{karya}/poster', [PublicController::class, 'poster'])->name('karya.poster');
Route::get('/profil/foto/{user}', [PublicController::class, 'profilePhoto'])->name('profil.foto');

Route::get('/masuk', [AuthController::class, 'showLogin'])->name('login');
Route::get('/daftar-akun', [AuthController::class, 'showRegister'])->name('signup');
Route::post('/masuk', [AuthController::class, 'login'])->name('login.submit');
Route::post('/daftar-akun', [AuthController::class, 'register'])->name('signup.submit');
Route::post('/keluar', [AuthController::class, 'logout'])->name('logout');

Route::get('/lomba/{lomba}/cover', [PublicController::class, 'lombaCover'])->name('lomba.cover');

Route::middleware('peserta')->group(function (): void {
    Route::get('/beranda', [ParticipantController::class, 'dashboard'])->name('beranda');
    Route::get('/lomba/{competition}/daftar', [ParticipantController::class, 'showRegistration'])->name('lomba.register');
    Route::get('/karya/unggah', [ParticipantController::class, 'showUpload'])->name('karya.upload');
    Route::post('/karya/unggah', [ParticipantController::class, 'upload'])->name('karya.upload.submit');
    Route::get('/notifikasi', [ParticipantController::class, 'notifications'])->name('participant.notifications');
    Route::post('/notifikasi/baca', [ParticipantController::class, 'markNotificationsRead'])->name('participant.notifications.read');
    Route::get('/riwayat', [ParticipantController::class, 'history'])->name('participant.history');
    Route::get('/profil', [ParticipantController::class, 'showProfile'])->name('participant.profile');
    Route::post('/profil', [ParticipantController::class, 'updateProfile'])->name('participant.profile.update');
    Route::post('/profil/kata-sandi', [ParticipantController::class, 'updatePassword'])->name('participant.password');
});

Route::prefix('panitia')->name('panitia.')->middleware('panitia')->group(function (): void {
    Route::middleware(EnsureRw::class)->prefix('kelola-panitia')->name('staff.')->group(function (): void {
        Route::get('/', [PanitiaManagementController::class, 'index'])->name('index');
        Route::get('/tambah', [PanitiaManagementController::class, 'create'])->name('create');
        Route::post('/', [PanitiaManagementController::class, 'store'])->name('store');
        Route::get('/{panitia}/edit', [PanitiaManagementController::class, 'edit'])
            ->whereNumber('panitia')
            ->name('edit');
        Route::put('/{panitia}', [PanitiaManagementController::class, 'update'])
            ->whereNumber('panitia')
            ->name('update');
        Route::patch('/{panitia}/status', [PanitiaManagementController::class, 'toggleStatus'])
            ->whereNumber('panitia')
            ->name('toggle-status');
    });

    Route::get('/lomba', [LombaController::class, 'index'])->name('lomba.index');
    Route::get('/lomba/tambah', [LombaController::class, 'create'])->name('lomba.create');
    Route::post('/lomba', [LombaController::class, 'store'])->name('lomba.store');
    Route::get('/lomba/{lomba}/edit', [LombaController::class, 'edit'])->name('lomba.edit');
    Route::put('/lomba/{lomba}', [LombaController::class, 'update'])->name('lomba.update');
    Route::delete('/lomba/{lomba}', [LombaController::class, 'destroy'])->name('lomba.destroy');
    Route::get('/dashboard', [PanitiaController::class, 'dashboard'])->name('dashboard');
    Route::get('/karya', [PanitiaController::class, 'karyaIndex'])->name('karya.index');
    Route::get('/karya/{karya}', [PanitiaController::class, 'karyaShow'])->name('karya.show');
    Route::post('/karya/{karya}/status', [PanitiaController::class, 'updateStatus'])->name('karya.status');
    Route::get('/ai-detector', [PanitiaController::class, 'detectorIndex'])->name('detector.index');
    Route::post('/ai-detector/{karya}/ulang', [PanitiaController::class, 'retryDetection'])->name('detector.retry');
    Route::get('/kandidat', [PanitiaController::class, 'candidates'])->name('candidates.index');
    Route::post('/kandidat/{karya}', [PanitiaController::class, 'toggleCandidate'])->name('candidates.toggle');
    Route::get('/pemenang', [PanitiaController::class, 'winners'])->name('winners.index');
    Route::post('/pemenang', [PanitiaController::class, 'saveWinners'])->name('winners.save');
    Route::post('/pemenang/publikasi', [PanitiaController::class, 'publishWinners'])->name('winners.publish');
    Route::get('/pengumuman', [PanitiaController::class, 'announcements'])->name('announcements.index');
    Route::post('/pengumuman', [PanitiaController::class, 'storeAnnouncement'])->name('announcements.store');
    Route::post('/pengumuman/{announcement}', [PanitiaController::class, 'updateAnnouncement'])->name('announcements.update');
    Route::post('/pengumuman/{announcement}/hapus', [PanitiaController::class, 'deleteAnnouncement'])->name('announcements.delete');
    Route::get('/notifikasi', [PanitiaController::class, 'notifications'])->name('notifications');
    Route::get('/riwayat', [PanitiaController::class, 'history'])->name('history');
    Route::get('/profil', [PanitiaController::class, 'showProfile'])->name('profile');
    Route::post('/profil', [PanitiaController::class, 'updateProfile'])->name('profile.update');
});
