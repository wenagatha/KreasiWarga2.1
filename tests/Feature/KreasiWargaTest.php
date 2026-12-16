<?php

namespace Tests\Feature;

use App\Jobs\CheckPosterWithDetector;
use App\Models\Karya;
use App\Models\Lomba;
use App\Models\Notifikasi;
use App\Models\Rt;
use App\Models\User;
use App\Support\BerkasStorage;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class KreasiWargaTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('s3');
    }

    public function test_public_pages_render(): void
    {
        $this->get('/')
            ->assertOk()
            ->assertSee('KreasiWarga')
            ->assertSee('Lingkunganku Bersih, Wargaku Sehat')
            ->assertSee('Semangat Gotong Royong RW 05')
            ->assertSee('Pesta Rakyat & Hari Jadi Kampung');
        $this->get('/galeri')->assertOk();
        $this->get('/pemenang')->assertOk()->assertSee('Belum ada pemenang');
        $this->get('/pengumuman')->assertOk();
        $this->get('/masuk')->assertOk();
        $this->get('/daftar-akun')->assertOk();
    }

    public function test_landing_header_centers_brand_with_notification_and_menu_actions(): void
    {
        $this->get('/')
            ->assertOk()
            ->assertSee('class="pnav landing-pnav"', false)
            ->assertSee('landing-brand', false)
            ->assertSee('aria-label="Notifikasi"', false)
            ->assertSee('aria-label="Profil"', false)
            ->assertSee('Beranda')
            ->assertSee('Galeri Karya')
            ->assertSee('Pengumuman')
            ->assertSee('Pemenang');
    }

    public function test_landing_notification_icon_opens_popover_without_opening_profile(): void
    {
        $participant = User::factory()->create();
        Notifikasi::factory()->for($participant)->create([
            'pesan' => 'Karya berhasil diperbarui.',
        ]);

        $this->actingAs($participant)
            ->get('/')
            ->assertOk()
            ->assertSee('<button type="button" class="landing-icon" aria-label="Notifikasi" aria-expanded="false" data-notification-toggle>', false)
            ->assertSee('Karya berhasil diperbarui.')
            ->assertDontSee('<a href="'.route('participant.profile').'" class="landing-icon" aria-label="Notifikasi"', false);
    }

    public function test_public_pages_use_the_same_header_layout(): void
    {
        foreach (['/galeri', '/pengumuman', '/pemenang'] as $page) {
            $this->get($page)
                ->assertOk()
                ->assertSee('class="pnav landing-pnav"', false)
                ->assertSee('aria-label="Notifikasi"', false)
                ->assertSee('aria-label="Profil"', false);
        }
    }

    public function test_landing_page_shows_competition_choices_below_how_to_join(): void
    {
        $this->travelTo('2026-12-14 10:00:00');

        $this->get('/')
            ->assertOk()
            ->assertSee('Kompetisi pilihan')
            ->assertSee('Lingkunganku Bersih, Wargaku Sehat')
            ->assertDontSee('Semangat Gotong Royong RW 05')
            ->assertDontSee('Pesta Rakyat & Hari Jadi Kampung')
            ->assertSee('href="'.route('signup').'" class="comp landing-comp is-open"', false);
    }

    public function test_participant_can_open_registration_form_for_selected_competition(): void
    {
        $participant = User::factory()->create();

        $this->actingAs($participant)
            ->get(route('lomba.register', 'semangat-gotong-royong-rw-05'))
            ->assertOk()
            ->assertSee('Form Pendaftaran')
            ->assertSee('aria-current="page"', false)
            ->assertSee('Semangat Gotong Royong RW 05')
            ->assertSee('Kirim karya')
            ->assertSee('action="'.route('karya.upload.submit').'"', false);
    }

    public function test_participant_and_panitia_pages_require_the_correct_role(): void
    {
        $this->get('/beranda')->assertRedirect(route('login', ['next' => '/beranda']));
        $this->get('/panitia/dashboard')->assertRedirect(route('login', ['next' => '/panitia/dashboard']));

        $participant = User::factory()->create();
        $this->actingAs($participant)->get('/panitia/dashboard')->assertRedirect(route('beranda'));

        $panitia = User::factory()->panitia()->create();
        $this->actingAs($panitia)->get('/beranda')->assertRedirect(route('panitia.dashboard'));
    }

    public function test_rw_can_use_panitia_dashboard_but_is_redirected_from_participant_pages(): void
    {
        $rw = User::factory()->rw()->create();

        $this->actingAs($rw)
            ->get(route('panitia.dashboard'))
            ->assertOk()
            ->assertSee('Pengurus RW')
            ->assertSee(route('panitia.staff.index'), false);

        $this->get(route('beranda'))
            ->assertRedirect(route('panitia.dashboard'));
    }

    public function test_rw_can_create_edit_and_deactivate_panitia_for_any_rt(): void
    {
        $rw = User::factory()->rw()->create();
        $firstRt = Rt::create(['nama' => 'RT Pertama', 'kode' => 'RT-P', 'aktif' => true]);
        $secondRt = Rt::create(['nama' => 'RT Kedua', 'kode' => 'RT-K', 'aktif' => true]);

        $this->actingAs($rw)
            ->get(route('panitia.staff.index'))
            ->assertOk()
            ->assertSee('Kelola panitia')
            ->assertSee(route('panitia.staff.create'), false);

        $this->get(route('panitia.staff.create'))
            ->assertOk()
            ->assertSee('Tambah panitia')
            ->assertSee('RT penugasan');

        $this->post(route('panitia.staff.store'), [
            'name' => 'Panitia Baru',
            'email' => 'panitia.baru@example.com',
            'password' => 'temporary123',
            'password_confirmation' => 'temporary123',
            'rt_id' => $secondRt->id,
            'role' => User::ROLE_RW,
        ])->assertRedirect(route('panitia.staff.index'));

        $panitia = User::where('email', 'panitia.baru@example.com')->firstOrFail();
        $this->assertSame(User::ROLE_PANITIA, $panitia->role);
        $this->assertSame($secondRt->id, $panitia->rt_id);
        $this->assertTrue($panitia->aktif);

        $this->get(route('panitia.staff.edit', $panitia))
            ->assertOk()
            ->assertSee('Edit panitia');

        $this->put(route('panitia.staff.update', $panitia), [
            'name' => 'Panitia Diperbarui',
            'email' => 'panitia.baru@example.com',
            'rt_id' => $firstRt->id,
        ])->assertRedirect(route('panitia.staff.index'));

        $panitia->refresh();
        $this->assertSame('Panitia Diperbarui', $panitia->name);
        $this->assertSame($firstRt->id, $panitia->rt_id);

        $this->patch(route('panitia.staff.toggle-status', $panitia))
            ->assertRedirect(route('panitia.staff.index'));

        $panitia->refresh();
        $this->assertFalse($panitia->aktif);

        $this->actingAs($panitia)
            ->get(route('panitia.dashboard'))
            ->assertRedirect(route('login'));

        $this->post(route('login.submit'), [
            'email' => 'panitia.baru@example.com',
            'password' => 'temporary123',
        ])->assertSessionHasErrors('email');

        $this->assertGuest();
    }

    public function test_rw_can_add_custom_rt_to_database_when_creating_or_editing_panitia(): void
    {
        $rw = User::factory()->rw()->create();

        $this->actingAs($rw)
            ->get(route('panitia.staff.create'))
            ->assertOk()
            ->assertSee('Masukkan RT lainnya')
            ->assertSee('Kode RT')
            ->assertDontSee('Nama RT baru');

        $this->post(route('panitia.staff.store'), [
            'name' => 'Panitia RT Kustom',
            'email' => 'panitia.rt.kustom@example.com',
            'password' => 'temporary123',
            'password_confirmation' => 'temporary123',
            'rt_id' => 'custom',
            'rt_baru_kode' => 'rt-90',
        ])->assertRedirect(route('panitia.staff.index'));

        $panitia = User::where('email', 'panitia.rt.kustom@example.com')->firstOrFail();
        $rtKustom = Rt::where('kode', 'RT-90')->firstOrFail();
        $this->assertSame('RT-90', $rtKustom->nama);
        $this->assertSame($rtKustom->id, $panitia->rt_id);

        $this->get(route('panitia.staff.create'))
            ->assertOk()
            ->assertSee('RT-90');

        $this->get(route('panitia.staff.edit', $panitia))
            ->assertOk()
            ->assertSee('Masukkan RT lainnya');

        $this->put(route('panitia.staff.update', $panitia), [
            'name' => 'Panitia RT Kustom',
            'email' => 'panitia.rt.kustom@example.com',
            'rt_id' => 'custom',
            'rt_baru_kode' => 'rt-91',
        ])->assertRedirect(route('panitia.staff.index'));

        $panitia->refresh();
        $rtBaru = Rt::where('kode', 'RT-91')->firstOrFail();
        $this->assertSame($rtBaru->id, $panitia->rt_id);

        $this->post(route('panitia.staff.store'), [
            'name' => 'Panitia Duplikat',
            'email' => 'panitia.duplikat@example.com',
            'password' => 'temporary123',
            'password_confirmation' => 'temporary123',
            'rt_id' => 'custom',
            'rt_baru_kode' => 'rt-90',
        ])->assertSessionHasErrors('rt_baru_kode');

        $this->assertDatabaseMissing('users', ['email' => 'panitia.duplikat@example.com']);
    }

    public function test_panitia_cannot_manage_other_panitia_accounts(): void
    {
        $panitia = User::factory()->panitia()->create();

        $this->actingAs($panitia)
            ->get(route('panitia.staff.index'))
            ->assertForbidden();
    }

    public function test_rw_can_create_rt_scoped_competitions_for_any_active_rt(): void
    {
        $rw = User::factory()->rw()->create();
        $rt = Rt::create(['nama' => 'RT Pilihan', 'kode' => 'RT-P', 'aktif' => true]);
        Rt::create(['nama' => 'RT Nonaktif', 'kode' => 'RT-N', 'aktif' => false]);

        $this->actingAs($rw)
            ->get(route('panitia.lomba.create'))
            ->assertOk()
            ->assertSee('RT Pilihan (RT-P)')
            ->assertDontSee('RT Nonaktif (RT-N)');

        $this->post(route('panitia.lomba.store'), [
            'nama' => 'Lomba RT Pilihan',
            'batas_pendaftaran' => now()->addDay()->toDateTimeString(),
            'cakupan' => 'rt',
            'rt_id' => $rt->id,
            'status' => 'aktif',
        ])->assertRedirect(route('panitia.lomba.index'));

        $lomba = Lomba::where('nama', 'Lomba RT Pilihan')->firstOrFail();
        $this->assertSame([$rt->id], $lomba->rts->modelKeys());
    }

    public function test_panitia_remains_limited_to_its_assigned_rt_for_scoped_competitions(): void
    {
        $assignedRt = Rt::create(['nama' => 'RT Tugas', 'kode' => 'RT-T', 'aktif' => true]);
        $otherRt = Rt::create(['nama' => 'RT Lain', 'kode' => 'RT-L', 'aktif' => true]);
        $panitia = User::factory()->panitia()->create(['rt_id' => $assignedRt->id]);

        $this->actingAs($panitia)
            ->get(route('panitia.lomba.create'))
            ->assertOk()
            ->assertSee('RT Tugas (RT-T)')
            ->assertDontSee('RT Lain (RT-L)');

        $this->post(route('panitia.lomba.store'), [
            'nama' => 'Lomba RT Lain',
            'batas_pendaftaran' => now()->addDay()->toDateTimeString(),
            'cakupan' => 'rt',
            'rt_id' => $otherRt->id,
            'status' => 'aktif',
        ])->assertSessionHasErrors('rt_id');

        $this->assertDatabaseMissing('lombas', ['nama' => 'Lomba RT Lain']);
    }

    public function test_panitia_dashboard_shows_monitoring_overview_and_latest_works(): void
    {
        $panitia = User::factory()->panitia()->create();
        Karya::factory()->create([
            'nama_peserta' => 'Budi Warga',
            'judul' => 'Poster Kebersihan',
            'status' => Karya::STATUS_MENUNGGU,
        ]);

        $this->actingAs($panitia)
            ->get(route('panitia.dashboard'))
            ->assertOk()
            ->assertSee('Monitoring & Tinjauan Karya')
            ->assertSee('Tren Unggahan Karya Harian')
            ->assertSee('Daftar Karya Terbaru untuk Ditinjau')
            ->assertSee('Poster Kebersihan');
    }

    public function test_panitia_can_open_lomba_management_page(): void
    {
        $panitia = User::factory()->panitia()->create();

        $this->actingAs($panitia)
            ->get(route('panitia.lomba.index'))
            ->assertOk()
            ->assertSee('Kelola Lomba');

        $this->actingAs($panitia)
            ->get(route('panitia.lomba.create'))
            ->assertOk()
            ->assertSee('Upload Gambar / Cover Lomba')
            ->assertSee('Jadwal Pendaftaran')
            ->assertSee('Cakupan Peserta')
            ->assertSee('Status Lomba');
    }

    public function test_panitia_cover_upload_is_stored_in_s3_and_shown_on_landing(): void
    {
        $panitia = User::factory()->panitia()->create();

        $this->actingAs($panitia)
            ->post(route('panitia.lomba.store'), [
                'nama' => 'Lomba Cover S3',
                'batas_pendaftaran' => now()->addDay()->toDateTimeString(),
                'cakupan' => 'semua',
                'status' => 'aktif',
                'gambar' => UploadedFile::fake()->create('cover.png', 100, 'image/png'),
            ])
            ->assertRedirect(route('panitia.lomba.index'));

        $lomba = Lomba::where('nama', 'Lomba Cover S3')->firstOrFail();
        Storage::disk('s3')->assertExists($lomba->gambar);

        $coverUrl = route('lomba.cover', $lomba);
        $this->get(route('home'))
            ->assertOk()
            ->assertSee('src="'.$coverUrl.'"', false);

        $this->get($coverUrl)->assertOk();
    }

    public function test_panitia_can_edit_and_delete_their_own_lomba_with_string_owner_id(): void
    {
        $panitia = User::factory()->panitia()->create();
        $lomba = Lomba::create([
            'slug' => 'lomba-panitia-test',
            'nama' => 'Lomba Panitia Test',
            'batas_pendaftaran' => '2030-01-01 00:00:00',
            'cakupan' => 'semua',
            'status' => 'draft',
            'dibuat_oleh' => (string) $panitia->id,
        ]);

        $this->assertSame($panitia->id, $lomba->dibuat_oleh);

        $this->actingAs($panitia)
            ->get(route('panitia.lomba.index'))
            ->assertOk()
            ->assertSee(route('panitia.lomba.edit', $lomba), false)
            ->assertSee(route('panitia.lomba.destroy', $lomba), false)
            ->assertSee('class="confirm-dialog"', false)
            ->assertSee('Tidak, batal')
            ->assertSee('Ya, hapus');

        $this->actingAs($panitia)
            ->get(route('panitia.lomba.edit', $lomba))
            ->assertOk();

        $this->actingAs($panitia)
            ->delete(route('panitia.lomba.destroy', $lomba))
            ->assertRedirect(route('panitia.lomba.index'));

        $this->assertDatabaseMissing('lombas', ['id' => $lomba->id]);
    }

    public function test_participant_profile_sidebar_only_shows_edit_profile_history_and_help(): void
    {
        $participant = User::factory()->create();

        $this->actingAs($participant)
            ->get(route('participant.profile'))
            ->assertOk()
            ->assertSee('Edit Profil')
            ->assertSee('Kompetisi pilihan')
            ->assertSee('Riwayat')
            ->assertSee('Butuh bantuan?')
            ->assertDontSee('Unggah Karya')
            ->assertDontSee('Pengumuman')
            ->assertDontSee('<li><a href="'.route('participant.notifications').'"', false)
            ->assertDontSee('Galeri Karya')
            ->assertDontSee('Pemenang')
            ->assertDontSee('<li><form method="post" action="'.route('logout').'"', false);
    }

    public function test_participant_profile_and_history_links_highlight_the_current_page(): void
    {
        $participant = User::factory()->create();

        $this->actingAs($participant)
            ->get(route('participant.profile'))
            ->assertOk()
            ->assertSee('aria-current="page"', false);

        $this->get(route('participant.history'))
            ->assertOk()
            ->assertSee('aria-current="page"', false);
    }

    public function test_panitia_profile_and_history_links_highlight_the_current_page(): void
    {
        $panitia = User::factory()->panitia()->create();

        $this->actingAs($panitia)
            ->get(route('panitia.profile'))
            ->assertOk()
            ->assertSee('aria-current="page"', false);

        $this->get(route('panitia.history'))
            ->assertOk()
            ->assertSee('aria-current="page"', false);
    }

    public function test_competition_choice_sidebar_link_opens_dashboard_competitions(): void
    {
        $participant = User::factory()->create();

        $this->actingAs($participant)
            ->get(route('beranda'))
            ->assertOk()
            ->assertSee('href="'.route('beranda').'"', false)
            ->assertSee('Kompetisi pilihan')
            ->assertSee('Pendaftaran dibuka');
    }

    public function test_dashboard_notification_icon_opens_notification_popover(): void
    {
        $participant = User::factory()->create();
        Notifikasi::factory()->for($participant)->create([
            'pesan' => 'Karya berhasil diperbarui.',
        ]);

        $this->actingAs($participant)
            ->get(route('beranda'))
            ->assertOk()
            ->assertSee('<button type="button" class="iconbtn" aria-label="Notifikasi" aria-expanded="false" data-notification-toggle>', false)
            ->assertSee('data-notification-sheet hidden', false)
            ->assertSee('Karya berhasil diperbarui.')
            ->assertSee('Tandai semua dibaca')
            ->assertDontSee('<a class="iconbtn" href="'.route('participant.notifications').'" aria-label="Notifikasi">', false);
    }

    public function test_profile_page_does_not_show_notification_icon(): void
    {
        $participant = User::factory()->create();

        $this->actingAs($participant)
            ->get(route('participant.profile'))
            ->assertOk()
            ->assertDontSee('aria-label="Notifikasi"', false);
    }

    public function test_participant_can_logout_from_profile(): void
    {
        $participant = User::factory()->create();

        $this->actingAs($participant)
            ->get(route('participant.profile'))
            ->assertOk()
            ->assertSee('Keluar dari akun')
            ->assertSee('action="'.route('logout').'"', false);

        $this->post(route('logout'))
            ->assertRedirect(route('home'));

        $this->assertGuest();
    }

    public function test_participant_can_upload_and_display_profile_photo(): void
    {
        $participant = User::factory()->create();
        $photo = UploadedFile::fake()->create('profile.jpg', 100, 'image/jpeg');

        $this->actingAs($participant)
            ->post(route('participant.profile.update'), [
                'name' => $participant->name,
                'email' => $participant->email,
                'foto' => $photo,
            ])
            ->assertRedirect(route('participant.profile'));

        $participant->refresh();
        $this->assertNotNull($participant->foto_profil);
        Storage::disk('s3')->assertExists($participant->foto_profil);

        $this->actingAs($participant)
            ->get(route('beranda'))
            ->assertOk()
            ->assertSee(route('profil.foto', $participant), false);

        $this->actingAs($participant)
            ->get(route('profil.foto', $participant))
            ->assertOk();
    }

    public function test_participant_sees_open_competition_with_upload_link(): void
    {
        $participant = User::factory()->create();
        $this->travelTo('2026-12-20 16:58:00');

        $this->actingAs($participant)
            ->get(route('beranda'))
            ->assertOk()
            ->assertSee('Kompetisi pilihan')
            ->assertSee('Pendaftaran dibuka')
            ->assertSee(
                'href="'.route('lomba.register', 'lingkunganku-bersih-wargaku-sehat').'" class="comp comp-featured is-open" aria-label="Daftar lomba Lingkunganku Bersih, Wargaku Sehat"',
                false
            );
    }

    public function test_participant_dashboard_does_not_show_upcoming_competition(): void
    {
        $participant = User::factory()->create();

        $this->actingAs($participant)
            ->get(route('beranda'))
            ->assertOk()
            ->assertDontSee('UPCOMING')
            ->assertDontSee('comp-upcoming', false)
            ->assertSee('Notifikasi terbaru')
            ->assertSee('Riwayat terbaru');
    }

    public function test_participant_sees_closed_competition_without_upload_link(): void
    {
        $participant = User::factory()->create();
        $this->travelTo('2026-12-20 17:00:00');

        $this->actingAs($participant)
            ->get(route('beranda'))
            ->assertOk()
            ->assertSee('Pendaftaran ditutup')
            ->assertDontSee('aria-label="Daftar lomba ', false);
    }

    public function test_register_then_login_creates_only_participant(): void
    {
        $rt = Rt::create([
            'nama' => 'RT 01',
            'kode' => 'RT01',
            'aktif' => true,
        ]);

        $this->post('/daftar-akun', [
            'name' => 'Budi Warga',
            'email' => 'budi@example.com',
            'password' => 'rahasia123',
            'password_confirmation' => 'rahasia123',
            'rt_id' => $rt->id,
        ])->assertRedirect(route('beranda'));

        $this->assertDatabaseHas('users', [
            'email' => 'budi@example.com',
            'role' => User::ROLE_PESERTA,
            'rt_id' => $rt->id,
        ]);

        $this->post('/keluar')->assertRedirect(route('home'));
        $this->post('/masuk', [
            'email' => 'budi@example.com',
            'password' => 'rahasia123',
        ])->assertRedirect(route('beranda'));
    }

    public function test_registration_form_lists_only_active_rts(): void
    {
        Rt::create(['nama' => 'RT Aktif', 'kode' => 'RT-A', 'aktif' => true]);
        Rt::create(['nama' => 'RT Nonaktif', 'kode' => 'RT-N', 'aktif' => false]);

        $this->get(route('signup'))
            ->assertOk()
            ->assertSee('RT Aktif')
            ->assertDontSee('RT Nonaktif');
    }

    public function test_registration_rejects_inactive_rt(): void
    {
        $rt = Rt::create([
            'nama' => 'RT Nonaktif',
            'kode' => 'RT-N',
            'aktif' => false,
        ]);

        $this->post(route('signup.submit'), [
            'name' => 'Budi Warga',
            'email' => 'budi@example.com',
            'password' => 'rahasia123',
            'password_confirmation' => 'rahasia123',
            'rt_id' => $rt->id,
        ])->assertSessionHasErrors('rt_id');

        $this->assertDatabaseMissing('users', ['email' => 'budi@example.com']);
    }

    public function test_participant_sees_only_competitions_for_rt_selected_at_registration(): void
    {
        $selectedRt = Rt::create(['nama' => 'RT Pilihan', 'kode' => 'RT-P', 'aktif' => true]);
        $otherRt = Rt::create(['nama' => 'RT Lain', 'kode' => 'RT-L', 'aktif' => true]);

        $selectedCompetition = Lomba::create([
            'slug' => 'lomba-rt-pilihan',
            'nama' => 'Lomba RT Pilihan',
            'batas_pendaftaran' => now()->addDay(),
            'cakupan' => 'rt',
            'status' => 'aktif',
        ]);
        $selectedCompetition->rts()->attach($selectedRt);

        $otherCompetition = Lomba::create([
            'slug' => 'lomba-rt-lain',
            'nama' => 'Lomba RT Lain',
            'batas_pendaftaran' => now()->addDay(),
            'cakupan' => 'rt',
            'status' => 'aktif',
        ]);
        $otherCompetition->rts()->attach($otherRt);

        $this->post(route('signup.submit'), [
            'name' => 'Budi Warga',
            'email' => 'budi@example.com',
            'password' => 'rahasia123',
            'password_confirmation' => 'rahasia123',
            'rt_id' => $selectedRt->id,
        ])->assertRedirect(route('beranda'));

        $this->get(route('beranda'))
            ->assertOk()
            ->assertSee('Lomba RT Pilihan')
            ->assertDontSee('Lomba RT Lain');

        $this->get(route('lomba.register', 'lomba-rt-lain'))
            ->assertNotFound();
    }

    public function test_competition_counts_match_submitted_participants_on_public_and_panitia_pages(): void
    {
        Queue::fake();
        $firstCompetition = Lomba::create([
            'slug' => 'lomba-hitung-peserta-pertama',
            'nama' => 'Lomba Peserta Pertama',
            'batas_pendaftaran' => now()->addDay(),
            'cakupan' => 'semua',
            'status' => 'aktif',
        ]);
        $secondCompetition = Lomba::create([
            'slug' => 'lomba-hitung-peserta-kedua',
            'nama' => 'Lomba Peserta Kedua',
            'batas_pendaftaran' => now()->addDays(2),
            'cakupan' => 'semua',
            'status' => 'aktif',
        ]);
        $firstParticipant = User::factory()->create();
        $secondParticipant = User::factory()->create();

        $submitWork = function (User $participant, Lomba $competition): void {
            $this->actingAs($participant)
                ->get(route('lomba.register', $competition->slug))
                ->assertOk()
                ->assertSee('name="lomba_id" value="'.$competition->id.'"', false);

            $this->post(route('karya.upload.submit'), [
                'lomba_id' => $competition->id,
                'nama_peserta' => $participant->name,
                'judul' => 'Poster '.$competition->nama,
                'deskripsi' => 'Karya tentang lingkungan.',
                'poster' => UploadedFile::fake()->create('poster.png', 100, 'image/png'),
            ])->assertRedirect(route('beranda'));
        };

        $submitWork($firstParticipant, $firstCompetition);
        $submitWork($firstParticipant, $secondCompetition);
        $submitWork($secondParticipant, $firstCompetition);

        $this->assertDatabaseCount('karya', 3);
        $this->assertDatabaseHas('karya', [
            'user_id' => $firstParticipant->id,
            'lomba_id' => $firstCompetition->id,
        ]);
        $this->assertDatabaseHas('karya', [
            'user_id' => $firstParticipant->id,
            'lomba_id' => $secondCompetition->id,
        ]);
        Queue::assertPushed(CheckPosterWithDetector::class, 3);

        $this->get(route('home'))
            ->assertOk()
            ->assertSee('2 peserta')
            ->assertSee('1 peserta');

        $panitia = User::factory()->panitia()->create();
        $this->actingAs($panitia)
            ->get(route('panitia.lomba.index'))
            ->assertOk()
            ->assertSee('<strong>2</strong>', false)
            ->assertSee('<strong>1</strong>', false);
    }

    public function test_participant_cannot_submit_work_to_a_competition_outside_their_rt(): void
    {
        $participantRt = Rt::create(['nama' => 'RT Peserta', 'kode' => 'RT-P', 'aktif' => true]);
        $competitionRt = Rt::create(['nama' => 'RT Lomba', 'kode' => 'RT-L', 'aktif' => true]);
        $competition = Lomba::create([
            'slug' => 'lomba-rt-lain',
            'nama' => 'Lomba RT Lain',
            'batas_pendaftaran' => now()->addDay(),
            'cakupan' => 'rt',
            'status' => 'aktif',
        ]);
        $competition->rts()->attach($competitionRt);
        $participant = User::factory()->create(['rt_id' => $participantRt->id]);

        $this->actingAs($participant)
            ->post(route('karya.upload.submit'), [
                'lomba_id' => $competition->id,
                'nama_peserta' => $participant->name,
                'judul' => 'Poster Warga',
                'deskripsi' => 'Karya tentang lingkungan.',
                'poster' => UploadedFile::fake()->create('poster.png', 100, 'image/png'),
            ])
            ->assertSessionHasErrors('lomba_id');

        $this->assertDatabaseMissing('karya', ['user_id' => $participant->id]);
    }

    public function test_upload_validates_format_and_size_then_dispatches_detector(): void
    {
        Queue::fake();
        $participant = User::factory()->create();

        $this->actingAs($participant)
            ->post('/karya/unggah', [
                'nama_peserta' => 'Budi',
                'judul' => 'Poster Hijau',
                'deskripsi' => 'Karya tentang kebersihan.',
                'poster' => UploadedFile::fake()->create('poster.docx', 10, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'),
            ])
            ->assertSessionHasErrors('poster');

        $this->actingAs($participant)
            ->post('/karya/unggah', [
                'nama_peserta' => 'Budi',
                'judul' => 'Poster Hijau',
                'deskripsi' => 'Karya tentang kebersihan.',
                'poster' => UploadedFile::fake()->create('poster.png', 10241, 'image/png'),
            ])
            ->assertSessionHasErrors('poster');

        $this->actingAs($participant)
            ->post('/karya/unggah', [
                'nama_peserta' => 'Budi',
                'judul' => 'Poster Hijau',
                'deskripsi' => 'Karya tentang kebersihan.',
                'poster' => UploadedFile::fake()->create('poster.png', 100, 'image/png'),
            ])
            ->assertRedirect(route('beranda'));

        $this->assertDatabaseHas('karya', [
            'user_id' => $participant->id,
            'judul' => 'Poster Hijau',
            'status' => Karya::STATUS_MENUNGGU,
        ]);
        $work = Karya::where('user_id', $participant->id)->firstOrFail();
        Storage::disk('s3')->assertExists($work->file_poster);
        Queue::assertPushed(CheckPosterWithDetector::class);
    }

    public function test_upload_succeeds_when_detector_connection_fails(): void
    {
        Http::fake(function (): void {
            throw new ConnectionException('TLS certificate verification failed.');
        });
        $participant = User::factory()->create();

        $this->actingAs($participant)
            ->post('/karya/unggah', [
                'nama_peserta' => 'Budi',
                'judul' => 'Poster Hijau',
                'deskripsi' => 'Karya tentang kebersihan.',
                'poster' => UploadedFile::fake()->create('poster.png', 100, 'image/png'),
            ])
            ->assertRedirect(route('beranda'));

        $this->assertDatabaseHas('karya', [
            'user_id' => $participant->id,
            'ai_status' => 'gagal',
            'perlu_cek_ai' => true,
        ]);
    }

    public function test_sightengine_detector_saves_ai_score_from_success_response(): void
    {
        Http::preventStrayRequests();
        Http::fake([
            'https://api.sightengine.com/1.0/check.json' => Http::response([
                'status' => 'success',
                'type' => ['ai_generated' => 0.97],
            ]),
        ]);
        config(['services.detector.cafile' => null]);

        $participant = User::factory()->create();
        $work = $participant->karya()->create([
            'nama_peserta' => 'Budi',
            'judul' => 'Poster Hijau',
            'deskripsi' => 'Karya tentang kebersihan.',
            'file_poster' => 'poster/'.bin2hex(random_bytes(16)).'.jpg',
            'status' => Karya::STATUS_MENUNGGU,
            'ai_status' => 'menunggu',
        ]);
        Storage::disk('s3')->put($work->file_poster, 'poster');

        (new CheckPosterWithDetector($work->id, $work->file_poster))
            ->handle(app(BerkasStorage::class));

        $this->assertDatabaseHas('karya', [
            'id' => $work->id,
            'ai_status' => 'selesai',
            'ai_skor' => 0.97,
            'perlu_cek_ai' => true,
        ]);
        Http::assertSent(fn ($request): bool => $request->url() === 'https://api.sightengine.com/1.0/check.json');
    }

    public function test_participant_cannot_open_another_participant_poster(): void
    {
        $owner = User::factory()->create();
        $other = User::factory()->create();
        $name = bin2hex(random_bytes(16)).'.png';
        $posterPath = 'poster/'.$name;
        Storage::disk('s3')->put($posterPath, 'poster');
        $work = Karya::factory()->create([
            'user_id' => $owner->id,
            'file_poster' => $posterPath,
            'status' => Karya::STATUS_MENUNGGU,
        ]);

        $this->actingAs($owner)->get(route('karya.poster', $work))->assertOk();
        $this->actingAs($other)->get(route('karya.poster', $work))->assertNotFound();

        $work->update(['status' => Karya::STATUS_DIVERIFIKASI]);
        $this->actingAs($other)->get(route('karya.poster', $work))->assertOk();
    }

    public function test_panitia_can_change_status_and_records_notification_and_history(): void
    {
        $participant = User::factory()->create();
        $panitia = User::factory()->panitia()->create();
        $work = Karya::factory()->create([
            'user_id' => $participant->id,
            'status' => Karya::STATUS_MENUNGGU,
        ]);

        $this->actingAs($panitia)->post(route('panitia.karya.status', $work), [
            'status' => Karya::STATUS_DIVERIFIKASI,
            'catatan_panitia' => 'Poster memenuhi ketentuan.',
        ])->assertRedirect(route('panitia.karya.show', $work));

        $this->assertDatabaseHas('karya', [
            'id' => $work->id,
            'status' => Karya::STATUS_DIVERIFIKASI,
        ]);
        $this->assertDatabaseHas('notifikasi', [
            'user_id' => $participant->id,
        ]);
        $this->assertDatabaseHas('riwayat', [
            'user_id' => $panitia->id,
            'aksi' => 'ubah_status',
        ]);
    }

    public function test_panitia_opening_work_automatically_marks_it_as_in_review(): void
    {
        $participant = User::factory()->create();
        $panitia = User::factory()->panitia()->create();
        $work = Karya::factory()->create([
            'user_id' => $participant->id,
            'status' => Karya::STATUS_MENUNGGU,
        ]);

        $this->actingAs($panitia)
            ->get(route('panitia.karya.show', $work))
            ->assertOk()
            ->assertSee('Ditinjau');

        $this->assertDatabaseHas('karya', [
            'id' => $work->id,
            'status' => Karya::STATUS_DITINJAU,
        ]);
        $this->assertDatabaseHas('notifikasi', [
            'user_id' => $participant->id,
            'pesan' => 'Karyamu sedang ditinjau oleh panitia.',
        ]);
        $this->assertDatabaseHas('riwayat', [
            'user_id' => $panitia->id,
            'aksi' => 'ubah_status',
        ]);
    }

    public function test_candidates_are_verified_only_and_limited_to_ten(): void
    {
        $panitia = User::factory()->panitia()->create();
        for ($i = 0; $i < 10; $i++) {
            Karya::factory()->create([
                'status' => Karya::STATUS_DIVERIFIKASI,
                'is_kandidat' => true,
            ]);
        }

        $eleventh = Karya::factory()->create([
            'status' => Karya::STATUS_DIVERIFIKASI,
            'is_kandidat' => false,
        ]);
        $this->actingAs($panitia)
            ->post(route('panitia.candidates.toggle', $eleventh))
            ->assertSessionHasErrors('kandidat');

        $unverified = Karya::factory()->create([
            'status' => Karya::STATUS_DITINJAU,
            'is_kandidat' => false,
        ]);
        $this->actingAs($panitia)
            ->post(route('panitia.candidates.toggle', $unverified))
            ->assertNotFound();
    }

    public function test_winners_must_be_exactly_three_candidates_and_publish_to_public_page(): void
    {
        $panitia = User::factory()->panitia()->create();
        $candidates = Karya::factory()->count(3)->create([
            'status' => Karya::STATUS_DIVERIFIKASI,
            'is_kandidat' => true,
        ]);

        $this->actingAs($panitia)->post('/panitia/pemenang', [
            'peringkat' => $candidates->take(2)->pluck('id')->all(),
        ])->assertSessionHasErrors('peringkat');

        $this->actingAs($panitia)->post('/panitia/pemenang', [
            'peringkat' => $candidates->pluck('id')->all(),
        ])->assertRedirect(route('panitia.winners.index'));

        foreach ($candidates as $rank => $candidate) {
            $this->assertDatabaseHas('karya', [
                'id' => $candidate->id,
                'peringkat' => $rank + 1,
            ]);
        }

        $this->get('/pemenang')->assertOk()->assertSee('Belum ada pemenang');
        $this->actingAs($panitia)->post('/panitia/pemenang/publikasi')
            ->assertRedirect(route('panitia.winners.index'));

        $this->assertDatabaseHas('pengumuman', ['kategori' => 'hasil']);
        foreach ($candidates as $candidate) {
            $this->assertDatabaseHas('notifikasi', ['user_id' => $candidate->user_id]);
        }
        $this->get('/pemenang')->assertOk()->assertSee($candidates->first()->judul);
    }
}
