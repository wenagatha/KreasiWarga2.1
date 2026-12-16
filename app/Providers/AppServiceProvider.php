<?php

namespace App\Providers;

use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\View;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        View::composer(['layouts.public', 'layouts.participant', 'layouts.panitia', 'public.*', 'participant.*', 'panitia.*'], function ($view): void {
            $user = Auth::user();
            $view->with([
                'authUser' => $user,
                'unreadCount' => $user ? $user->notifikasi()->where('dibaca', false)->count() : 0,
            ]);
        });

        View::composer('layouts.public', function ($view): void {
            $user = Auth::user();
            $view->with(
                'publicNotifications',
                $user ? $user->notifikasi()->latest()->limit(4)->get() : collect(),
            );
        });
    }
}
