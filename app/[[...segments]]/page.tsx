import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { currentUser, hasPanitiaAccess, requireUser, type AppUser } from "@/lib/auth";
import { submitAction } from "@/lib/actions";
import { query } from "@/lib/db";
import { mediaUrl } from "@/lib/storage";
import { createNotification, recordActivity } from "@/lib/activity";
import { HeroSlider } from "@/app/components/hero-slider";
import { ConfirmActionForm } from "@/app/components/confirm-action-form";

export const dynamic = "force-dynamic";

type SearchParams = Record<string, string | string[] | undefined>;
type Work = {
  id: number;
  user_id: number;
  nama_peserta: string;
  judul: string;
  deskripsi: string;
  file_poster: string;
  status: string;
  catatan_panitia: string | null;
  ai_skor: number | null;
  ai_status: string;
  perlu_cek_ai: boolean;
  is_kandidat: boolean;
  peringkat: number | null;
  diumumkan_pada: Date | null;
  created_at: Date;
  participant_name?: string;
  participant_email?: string;
  competition_name?: string | null;
};
type Announcement = {
  id: number;
  judul: string;
  isi: string;
  kategori: string;
  disematkan: boolean;
  dipublikasi: boolean;
  penulis: string;
  created_at: Date;
};
type Competition = {
  id: number | null;
  slug: string;
  nama: string;
  tagline: string | null;
  deskripsi: string | null;
  kategori: string | null;
  gambar: string | null;
  buka_pendaftaran?: Date | null;
  batas_pendaftaran: Date;
  cakupan: string;
  status: string;
  peserta?: number;
  dibuat_oleh?: number | null;
  pembuat_nama?: string | null;
  rt_names?: string | null;
};

const fallbackCompetitions: Competition[] = [
  {
    id: null,
    slug: "lingkunganku-bersih-wargaku-sehat",
    nama: "Lingkunganku Bersih, Wargaku Sehat",
    tagline: "Ajak tetangga peduli kebersihan lewat poster yang mudah diingat.",
    deskripsi: "Rancang poster yang mengajak warga menjaga kebersihan lingkungan: buang sampah pada tempatnya, kerja bakti rutin, dan merawat selokan.",
    kategori: "Poster digital",
    gambar: "images/kreasiwarga/poster-1.jpg",
    batas_pendaftaran: new Date("2026-12-20T23:59:00+07:00"),
    cakupan: "semua",
    status: "aktif",
    peserta: 0,
  },
  {
    id: null,
    slug: "semangat-gotong-royong-rw-05",
    nama: "Semangat Gotong Royong RW 05",
    tagline: "Rayakan kebersihan warga dalam satu karya visual yang hangat.",
    deskripsi: "Rancang poster yang mengajak warga RW 05 berpartisipasi dalam gotong royong, menjaga kebersihan, dan membangun lingkungan yang nyaman untuk semua.",
    kategori: "Poster cetak",
    gambar: "images/kreasiwarga/poster-2.jpg",
    buka_pendaftaran: null,
    batas_pendaftaran: new Date("2026-12-28T23:59:00+07:00"),
    cakupan: "semua",
    status: "aktif",
    peserta: 0,
  },
  {
    id: null,
    slug: "pesta-rakyat-hari-jadi-kampung",
    nama: "Pesta Rakyat & Hari Jadi Kampung",
    tagline: "Rancang poster acara tahunan untuk dipasang di seluruh kampung.",
    deskripsi: "Rancang poster acara tahunan yang menampilkan semangat kebersamaan warga, suasana perayaan, serta ajakan untuk hadir dan berpartisipasi.",
    kategori: "Poster digital",
    gambar: "images/kreasiwarga/poster-3.jpg",
    buka_pendaftaran: new Date("2027-01-05T00:00:00+07:00"),
    batas_pendaftaran: new Date("2027-01-20T23:59:00+07:00"),
    cakupan: "semua",
    status: "aktif",
    peserta: 0,
  },
];

function value(params: SearchParams, key: string): string {
  const found = params[key];
  return Array.isArray(found) ? found[0] ?? "" : found ?? "";
}

function currentPage(params: SearchParams): number {
  const parsed = Number(value(params, "page"));
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 1;
}

function Pagination({
  path,
  page,
  hasNext,
  filters = {},
}: {
  path: string;
  page: number;
  hasNext: boolean;
  filters?: Record<string, string>;
}) {
  const linkFor = (number: number) => {
    const search = new URLSearchParams({ ...filters, page: String(number) });
    return `${path}?${search.toString()}`;
  };
  if (page === 1 && !hasNext) {
    return null;
  }
  return (
    <nav className="pager" aria-label="Navigasi halaman">
      {page > 1 ? <Link href={linkFor(page - 1)} aria-label="Halaman sebelumnya">‹</Link> : <span className="pg-off" aria-hidden="true">‹</span>}
      <Link href={linkFor(page)} aria-current="page">{page}</Link>
      {hasNext ? <Link href={linkFor(page + 1)} aria-label="Halaman berikutnya">›</Link> : <span className="pg-off" aria-hidden="true">›</span>}
    </nav>
  );
}

function dateLabel(date: Date | string | null | undefined): string {
  if (!date) {
    return "Belum ditentukan";
  }
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "long",
    timeZone: "Asia/Jakarta",
  }).format(dateInstant(date));
}

function relativeDateLabel(value: Date | string): string {
  const elapsedSeconds = Math.round((dateInstant(value).getTime() - Date.now()) / 1_000);
  const units: Array<{ limit: number; seconds: number; unit: Intl.RelativeTimeFormatUnit }> = [
    { limit: 60, seconds: 1, unit: "second" },
    { limit: 3_600, seconds: 60, unit: "minute" },
    { limit: 86_400, seconds: 3_600, unit: "hour" },
    { limit: 2_592_000, seconds: 86_400, unit: "day" },
    { limit: 31_536_000, seconds: 2_592_000, unit: "month" },
    { limit: Number.POSITIVE_INFINITY, seconds: 31_536_000, unit: "year" },
  ];
  const selected = units.find(({ limit }) => Math.abs(elapsedSeconds) < limit) ?? units[units.length - 1];
  return new Intl.RelativeTimeFormat("id-ID", { numeric: "auto" }).format(
    Math.round(elapsedSeconds / selected.seconds),
    selected.unit,
  );
}

function dateInstant(value: Date | string): Date {
  if (value instanceof Date) {
    return value;
  }
  const normalized = value.trim().replace(" ", "T");
  return new Date(/[zZ]|[+-]\d{2}(?::?\d{2})?$/.test(normalized)
    ? normalized
    : `${normalized}+07:00`);
}

function ParticipantIcon({
  name,
}: {
  name: "flag" | "megaphone" | "user" | "folder" | "bell" | "menu" | "brush" | "upload" | "calendar" | "pin" | "users" | "logout" | "arrow" | "dashboard" | "trophy" | "eye" | "star";
}) {
  const paths: Record<typeof name, React.ReactNode> = {
    flag: <path d="M5 21V4m0 0h11l-2 4 2 4H5" />,
    megaphone: <><path d="M3 11v2a1 1 0 001 1h3l6 4V6l-6 4H4a1 1 0 00-1 1z" /><path d="M17 9a4 4 0 010 6" /></>,
    user: <><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 4-6 8-6s8 2 8 6" /></>,
    folder: <path d="M3 6a1 1 0 011-1h5l2 2h9a1 1 0 011 1v10a1 1 0 01-1 1H4a1 1 0 01-1-1z" />,
    bell: <><path d="M6 8a6 6 0 0112 0c0 7 3 8 3 8H3s3-1 3-8" /><path d="M10 20a2 2 0 004 0" /></>,
    menu: <path d="M4 6h16M4 12h16M4 18h16" />,
    brush: <><path d="M9.06 11.9l8.07-8.06a2.85 2.85 0 114.03 4.03l-8.06 8.08" /><path d="M7.07 14.94c-1.66 0-3 1.35-3 3.02 0 1.33-2.5 1.52-2 2.02 1.08 1.1 2.49 2.02 4 2.02 2.2 0 4-1.8 4-4.04a3.01 3.01 0 00-3-3.02z" /></>,
    upload: <path d="M12 16V4m-6 6 6-6 6 6M4 20h16" />,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4m8-4v4" /></>,
    pin: <><path d="M12 21s7-6.2 7-12a7 7 0 10-14 0c0 5.8 7 12 7 12z" /><circle cx="12" cy="9" r="2.5" /></>,
    users: <><circle cx="9" cy="8" r="3.5" /><path d="M2 20c0-3.5 3-5.5 7-5.5s7 2 7 5.5m0-15.5a3.5 3.5 0 010 7m2.5 3.3c2.1.6 3.5 2.3 3.5 5.2" /></>,
    logout: <><path d="M9 21H5a1 1 0 01-1-1V4a1 1 0 011-1h4m7 14 5-5-5-5m5 5H9" /></>,
    arrow: <path d="M5 12h14m-6-6 6 6-6 6" />,
    dashboard: <><rect x="3" y="3" width="8" height="8" rx="1" /><rect x="13" y="3" width="8" height="5" rx="1" /><rect x="13" y="10" width="8" height="11" rx="1" /><rect x="3" y="13" width="8" height="8" rx="1" /></>,
    trophy: <><path d="M8 4h8v5a4 4 0 01-8 0V4Zm0 2H4v2a4 4 0 004 4m8-6h4v2a4 4 0 01-4 4m-4 1v4m-4 3h8m-7-3h6" /></>,
    eye: <><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></>,
    star: <path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3Z" />,
  };

  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

function PageHeader({
  eyebrow,
  title,
  text,
  actions,
}: {
  eyebrow: string;
  title: string;
  text?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="ph">
      <div>
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        {text ? <p>{text}</p> : null}
      </div>
      {actions ? <div>{actions}</div> : null}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const [className, label] = status === "diverifikasi"
    ? ["b-ok", "Diverifikasi"]
    : status === "ditinjau"
      ? ["b-review", "Ditinjau"]
      : status === "ditolak"
        ? ["b-revisi", "Ditolak"]
        : ["b-draft", "Menunggu"];

  return <span className={`badge ${className}`}>{label}</span>;
}

function dateTimeLocalValue(value: Date | string | null | undefined): string {
  if (!value) {
    return "";
  }
  if (typeof value === "string" && !/[zZ]|[+-]\d{2}(?::?\d{2})?$/.test(value)) {
    return value.replace(" ", "T").slice(0, 16);
  }

  const parts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(dateInstant(value));
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}T${part("hour")}:${part("minute")}`;
}

function competitionStatus(competition: Competition): {
  label: string;
  opens: boolean;
} {
  const opensAt = competition.buka_pendaftaran
    ? dateInstant(competition.buka_pendaftaran)
    : null;
  const closesAt = dateInstant(competition.batas_pendaftaran);
  if (opensAt && Date.now() < opensAt.getTime()) {
    return { label: `Segera dibuka · Buka ${dateLabel(opensAt)}`, opens: false };
  }
  if (Date.now() <= closesAt.getTime()) {
    return { label: `Pendaftaran dibuka · Tutup ${dateLabel(closesAt)}`, opens: true };
  }
  return { label: `Pendaftaran ditutup · ${dateLabel(closesAt)}`, opens: false };
}

function Flash({ params, inApp = false }: { params: SearchParams; inApp?: boolean }) {
  const error = value(params, "error");
  const success = value(params, "success");
  if (!error && !success) {
    return null;
  }
  const messages: Record<string, string> = {
    karya: "Karya berhasil dikirim.",
    profil: "Profil berhasil diperbarui.",
    password: "Kata sandi berhasil diperbarui.",
    status: "Status karya berhasil diperbarui.",
    kandidat: "Pilihan kandidat diperbarui.",
    pemenang: "Pemenang berhasil dipilih.",
    publikasi: "Pemenang berhasil dipublikasikan.",
    pengumuman: "Pengumuman berhasil disimpan.",
    hapus: "Pengumuman berhasil dihapus.",
  };
  return (
    <div className={`flash-stack${inApp ? " in-app" : ""}`}>
      {success ? <div className="flash ok" role="status">{messages[success] ?? "Perubahan berhasil disimpan."}</div> : null}
      {error ? <div className="flash err" role="alert">{error}</div> : null}
    </div>
  );
}

function FormField({
  label,
  name,
  type = "text",
  required = false,
  defaultValue,
}: {
  label: string;
  name: string;
  type?: string;
  required?: boolean;
  defaultValue?: string;
}) {
  return (
    <label className="f">
      {label}
      <input className="input" name={name} type={type} required={required} defaultValue={defaultValue} />
    </label>
  );
}

function FormTextArea({
  label,
  name,
  required = false,
  defaultValue,
  rows,
}: {
  label: string;
  name: string;
  required?: boolean;
  defaultValue?: string;
  rows?: number;
}) {
  return (
    <label className="f">
      {label}
      <textarea className="input" name={name} rows={rows} required={required} defaultValue={defaultValue} />
    </label>
  );
}

function ActionForm({
  intent,
  children,
  returnTo,
  className = "kw-form",
}: {
  intent: string;
  children: React.ReactNode;
  returnTo?: string;
  className?: string;
}) {
  return (
    <form action={submitAction} className={className}>
      <input type="hidden" name="intent" value={intent} />
      {returnTo ? <input type="hidden" name="return_to" value={returnTo} /> : null}
      {children}
    </form>
  );
}

function AuthField({
  label,
  name,
  type = "text",
  autoComplete,
}: {
  label: string;
  name: string;
  type?: string;
  autoComplete: string;
}) {
  return (
    <div>
      <label className="f" htmlFor={name}>{label}<span aria-hidden="true" style={{ color: "var(--orange-deep)" }}> *</span></label>
      <input className="input" id={name} name={name} type={type} autoComplete={autoComplete} required />
    </div>
  );
}

async function publicHeader(user: AppUser | null) {
  const unread = user
    ? await query<{ count: string }>(
        "SELECT COUNT(*) AS count FROM notifikasi WHERE user_id = $1 AND dibaca = FALSE",
        [user.id],
      )
    : [];
  const notifications = user
    ? await query<{ pesan: string; dibaca: boolean; created_at: Date }>(
        "SELECT pesan, dibaca, created_at FROM notifikasi WHERE user_id = $1 ORDER BY created_at DESC LIMIT 3",
        [user.id],
      )
    : [];

  return (
    <header className="pnav landing-pnav">
      <div className="wrap">
        {user ? (
          <details className="notification-popover">
            <summary className="landing-icon iconbtn landing-notification-toggle" aria-label="Notifikasi">
              <ParticipantIcon name="bell" />
              {Number(unread[0]?.count ?? 0) > 0 ? <span className="pip" aria-hidden="true" /> : null}
            </summary>
            <div className="notification-sheet">
              <div className="notification-sheet-head">
                <h2>Notifikasi</h2>
                <Link href={hasPanitiaAccess(user) ? "/panitia/notifikasi" : "/notifikasi"}>Lihat semua</Link>
              </div>
              {notifications.length ? notifications.map((item, index) => (
                <article className={item.dibaca ? undefined : "is-unread"} key={`${item.created_at}-${index}`}>
                  <p>{item.pesan}</p>
                  <small>{relativeDateLabel(item.created_at)}</small>
                </article>
              )) : <p className="muted">Belum ada notifikasi.</p>}
              {!hasPanitiaAccess(user) && Number(unread[0]?.count ?? 0) > 0 ? (
                <ActionForm intent="notifications-read" className="">
                  <button className="notification-read" type="submit">Tandai semua dibaca</button>
                </ActionForm>
              ) : null}
            </div>
          </details>
        ) : <span aria-hidden="true" />}
        <Link className="logo landing-brand" href="/" aria-label="KreasiWarga beranda">
          <span className="logo-mark" aria-hidden="true">✎</span>
          <span>Kreasi<b>Warga</b></span>
        </Link>
        <div className="landing-header-actions">
          <details className="landing-menu">
            <summary aria-label="Buka menu"><ParticipantIcon name="menu" /></summary>
            <nav className="landing-menu-sheet" aria-label="Navigasi utama">
              <Link href="/">Beranda</Link>
              <Link href="/galeri">Galeri Karya</Link>
              <Link href="/pengumuman">Pengumuman</Link>
              <Link href="/pemenang">Pemenang</Link>
            </nav>
          </details>
          <Link href={user ? (hasPanitiaAccess(user) ? "/panitia/profil" : "/profil") : "/masuk"} className="landing-icon" aria-label="Profil">
            <ParticipantIcon name="user" />
          </Link>
        </div>
      </div>
    </header>
  );
}

function participantShell(
  children: React.ReactNode,
  params: SearchParams,
  user: AppUser,
  route: string,
) {
  const initials = user.name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toLocaleUpperCase("id-ID") ?? "")
    .join("");
  const isCompetitionRegistration = route === "/karya/unggah" || /^\/lomba\/[^/]+\/daftar$/.test(route);
  const profileImage = mediaUrl(user.foto_profil);

  return (
    <div className="app">
      <aside className="side" aria-label="Menu peserta">
        <Link className="logo" href="/" aria-label="KreasiWarga beranda">
          <span className="logo-mark" aria-hidden="true">✎</span>
          <span>Kreasi<b>Warga</b></span>
        </Link>
        <nav>
          <p className="grp">Menu peserta</p>
          <ul>
            <li>
              <Link href="/beranda" aria-current={route === "/beranda" ? "page" : undefined}>
                <ParticipantIcon name="flag" />Kompetisi pilihan
              </Link>
            </li>
            <li>
              <Link href="/pengumuman" aria-current={route === "/pengumuman" ? "page" : undefined}>
                <ParticipantIcon name="megaphone" />Pengumuman
              </Link>
            </li>
            {isCompetitionRegistration ? (
              <li className="subnav-item">
                <Link href={route} aria-current="page"><ParticipantIcon name="upload" />Form Pendaftaran</Link>
              </li>
            ) : null}
            <li>
              <Link href="/profil" aria-current={route === "/profil" ? "page" : undefined}>
                <ParticipantIcon name="user" />Edit Profil
              </Link>
            </li>
            <li>
              <Link href="/riwayat" aria-current={route === "/riwayat" ? "page" : undefined}>
                <ParticipantIcon name="folder" />Riwayat
              </Link>
            </li>
          </ul>
        </nav>
        <div className="side-foot">
          <ActionForm intent="logout">
            <button type="submit" className="btn btn-danger side-foot-btn">
              Keluar <ParticipantIcon name="logout" />
            </button>
          </ActionForm>
        </div>
      </aside>
      <div style={{ minWidth: 0 }}>
        <header className="topbar topbar-end">
          <div className="right">
            <Link className="iconbtn" href="/notifikasi" aria-label="Notifikasi">
              <ParticipantIcon name="bell" />
            </Link>
            <Link className="avatar" href="/profil" aria-label={`Profil ${user.name}`}>
              {profileImage ? <img src={profileImage} width="40" height="40" alt="" /> : initials}
            </Link>
            <div className="who"><b>{user.name}</b>{user.email}</div>
          </div>
        </header>
        <main className="main">
          <Flash params={params} inApp />
          {children}
        </main>
      </div>
    </div>
  );
}

async function shell(
  children: React.ReactNode,
  params: SearchParams,
  user: AppUser | null,
  isLanding = false,
  isAuth = false,
  participantRoute?: string,
  currentRoute = "/",
) {
  if (isAuth) {
    return (
      <div className="auth">
        <section className="auth-form">
          <Link className="logo" href="/" aria-label="KreasiWarga beranda">
            <span className="logo-mark"><ParticipantIcon name="brush" /></span>
            <span>Kreasi<b>Warga</b></span>
          </Link>
          <Flash params={params} inApp />
          {children}
        </section>
        <div className="auth-art" aria-hidden="true">
          <img src="/images/kreasiwarga/hero.jpg" alt="" />
        </div>
      </div>
    );
  }

  if (user?.role === "peserta" && participantRoute) {
    return participantShell(children, params, user, participantRoute);
  }

  if (user && hasPanitiaAccess(user) && currentRoute.startsWith("/panitia")) {
    const navigation = [
      { href: "/panitia/dashboard", label: "Dashboard", icon: "dashboard" as const },
      { href: "/panitia/lomba", label: "Kelola Lomba", icon: "trophy" as const },
      { href: "/panitia/karya", label: "Karya Peserta", icon: "folder" as const },
      { href: "/panitia/kandidat", label: "Kandidat", icon: "star" as const },
      { href: "/panitia/pemenang", label: "Pemenang", icon: "trophy" as const },
      { href: "/panitia/pengumuman", label: "Pengumuman", icon: "megaphone" as const },
      { href: "/panitia/notifikasi", label: "Notifikasi", icon: "bell" as const },
      { href: "/panitia/riwayat", label: "Riwayat", icon: "folder" as const },
      { href: "/panitia/profil", label: "Profil", icon: "user" as const },
      ...(user.role === "rw"
        ? [{ href: "/panitia/kelola-panitia", label: "Kelola Panitia", icon: "users" as const }]
        : []),
    ];

    return (
      <div className="app">
        <aside className="side admin" aria-label={`Menu ${user.role === "rw" ? "pengurus RW" : "panitia"}`}>
          <Link className="logo" href="/" aria-label="KreasiWarga beranda">
            <span className="logo-mark" aria-hidden="true">✎</span>
            <span>Kreasi<b>Warga</b></span>
          </Link>
          <nav>
            <p className="grp">{user.role === "rw" ? "Pengurus RW" : "Panitia"}</p>
            <ul>
              {navigation.map((item) => {
                const active = item.href === "/panitia/dashboard"
                  ? currentRoute === item.href
                  : currentRoute === item.href || currentRoute.startsWith(`${item.href}/`);
                return (
                  <li key={item.href}>
                    <Link href={item.href} aria-current={active ? "page" : undefined}>
                      <ParticipantIcon name={item.icon} />{item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
          <div className="side-foot">
            <ActionForm intent="logout">
              <button type="submit" className="btn btn-danger side-foot-btn">
                Keluar <ParticipantIcon name="logout" />
              </button>
            </ActionForm>
          </div>
        </aside>
        <div style={{ minWidth: 0 }}>
          <main className="main">
            <Flash params={params} inApp />
            {children}
          </main>
        </div>
      </div>
    );
  }

  if (isLanding) {
    return (
      <>
        {await publicHeader(user)}
        <Flash params={params} />
        <main>{children}</main>
        <footer className="pf">
          <div className="wrap">
            <div className="pf-grid">
              <div>
                <Link className="logo" href="/" aria-label="KreasiWarga beranda">
                  <span className="logo-mark" aria-hidden="true">✎</span>
                  <span>Kreasi<b>Warga</b></span>
                </Link>
                <p style={{ marginTop: 12, fontSize: 14 }}>Platform kreativitas warga untuk perlombaan, pengumpulan karya digital, dan penilaian di lingkungan RT/RW.</p>
              </div>
              <div><h4>Jelajahi</h4><ul><li><Link href="/galeri">Galeri Karya</Link></li><li><Link href="/pemenang">Pemenang</Link></li><li><Link href="/pengumuman">Pengumuman</Link></li></ul></div>
              <div><h4>Akun</h4><ul><li><Link href={user ? (hasPanitiaAccess(user) ? "/panitia/dashboard" : "/beranda") : "/masuk"}>{user ? "Dashboard" : "Masuk"}</Link></li>{!user ? <li><Link href="/daftar-akun">Daftar</Link></li> : null}</ul></div>
            </div>
            <p className="copy">© {new Date().getFullYear()} KreasiWarga. Dibuat untuk warga, oleh warga.</p>
          </div>
        </footer>
      </>
    );
  }

  return (
    <>
      {await publicHeader(user)}
      <Flash params={params} />
      <main className="kw-content">{children}</main>
      <footer className="kw-footer">
        Platform kreativitas warga untuk perlombaan dan karya digital tingkat RT/RW.
      </footer>
    </>
  );
}

async function getCompetitions(rtId?: number | null): Promise<Competition[]> {
  return query<Competition>(
    `SELECT l.id, l.slug, l.nama, l.tagline, l.deskripsi, l.kategori,
            l.gambar, l.buka_pendaftaran, l.batas_pendaftaran, l.cakupan, l.status,
            COUNT(k.id)::int AS peserta
       FROM lombas l
       LEFT JOIN lomba_rt lr ON lr.lomba_id = l.id
       LEFT JOIN karya k ON k.lomba_id = l.id
      WHERE l.status = 'aktif'
        AND l.batas_pendaftaran >= CURRENT_TIMESTAMP
        AND ($1::bigint IS NULL OR l.cakupan = 'semua' OR lr.rt_id = $1)
      GROUP BY l.id
      ORDER BY l.batas_pendaftaran
      LIMIT 3`,
    [rtId ?? null],
  );
}

async function workCard(work: Work) {
  return (
    <article className="kw-card kw-stack" key={work.id}>
      <Link href={`/galeri/${work.id}`}>
        <img className="kw-poster" src={mediaUrl(work.file_poster) ?? ""} alt={`Poster ${work.judul}`} />
      </Link>
      <div>
        <p className="kw-muted">{work.participant_name ?? work.nama_peserta} · {work.status}</p>
        <h3><Link href={`/galeri/${work.id}`}>{work.judul}</Link></h3>
        <p>{work.deskripsi}</p>
      </div>
    </article>
  );
}

async function workList(rows: Work[]) {
  if (!rows.length) {
    return <div className="kw-card"><p>Belum ada karya untuk ditampilkan.</p></div>;
  }
  return <div className="kw-grid">{await Promise.all(rows.map(workCard))}</div>;
}

async function landing(user: AppUser | null) {
  const [stats, competitions, works] = await Promise.all([
    query<{ participants: string; works: string }>(
      `SELECT
         (SELECT COUNT(*) FROM users WHERE role = 'peserta') AS participants,
         (SELECT COUNT(*) FROM karya) AS works`,
    ),
    getCompetitions(),
    query<Work>(
      `SELECT k.*, u.name AS participant_name
         FROM karya k JOIN users u ON u.id = k.user_id
        WHERE k.status = 'diverifikasi'
        ORDER BY k.created_at DESC LIMIT 3`,
    ),
  ]);
  const stat = stats[0];
  const displayedCompetitions = competitions.length ? competitions : fallbackCompetitions;
  return (
    <>
      <section className="hero">
        <div className="wrap hero-grid">
          <div className="hero-copy">
            <span className="eyebrow rise">
              <ParticipantIcon name="star" />
              Lomba kreatif tingkat RT/RW
            </span>
            <h1 className="rise d1" style={{ marginTop: 14 }}>
              Karya warga,<br />
              <span className="squiggle o">
                dipajang
                <svg viewBox="0 0 170 10" preserveAspectRatio="none" aria-hidden="true">
                  <path d="M2 7C30 1 50 9 80 4s48 2 88-2" fill="none" stroke="var(--yellow)" strokeWidth="3" />
                </svg>
              </span>{" "}
              bersama.
            </h1>
            <p className="lead rise d2">{displayedCompetitions[0]?.deskripsi ?? "Ikuti lomba poster digital di lingkunganmu, unggah karyamu, dan lihat siapa yang jadi juara."}</p>
            <div className="cta rise d3">
              <Link className="btn btn-primary" href={user ? "/karya/unggah" : "/daftar-akun"}>Ikut lomba <span aria-hidden="true">→</span></Link>
              <Link className="btn btn-secondary" href="/galeri">Lihat Galeri Karya</Link>
            </div>
            <div className="hero-stats rise d4">
              <div className="hero-stat-card"><strong>{displayedCompetitions.filter((competition) => competitionStatus(competition).opens).length}</strong><span>Lomba aktif</span></div>
              <div className="hero-stat-card"><strong>{Number(stat?.participants ?? 0).toLocaleString("id-ID")}</strong><span>Total peserta</span></div>
              <div className="hero-stat-card"><strong>{Number(stat?.works ?? 0).toLocaleString("id-ID")}</strong><span>Karya terkumpul</span></div>
            </div>
          </div>
          <HeroSlider />
        </div>
      </section>

      <section className="band" id="cara-ikut" aria-labelledby="how-title">
        <svg className="doodle" width="140" height="80" viewBox="0 0 140 80" style={{ right: "4%", top: 28, color: "var(--yellow)" }} aria-hidden="true">
          <path d="M4 40c22-32 20 32 42 0s20 32 42 0 20 32 48 0" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
        </svg>
        <svg className="doodle env-star" width="54" height="54" viewBox="0 0 54 54" aria-hidden="true">
          <path d="m27 3 6 16 17 1-13 10 5 17-15-10L12 47l5-17L4 20l17-1z" fill="none" stroke="currentColor" strokeWidth="3" />
        </svg>
        <svg className="doodle env-spark" width="42" height="42" viewBox="0 0 42 42" aria-hidden="true">
          <path d="M21 2v38M2 21h38M8 8l26 26m0-26L8 34" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
        </svg>
        <div className="wrap">
          <span className="eyebrow" style={{ color: "var(--yellow)" }}>Cara ikut</span>
          <h2 id="how-title" style={{ marginTop: 8 }}>Empat langkah, dari ide ke panggung.</h2>
          <p className="sub">Tidak perlu jago desain atau paham teknologi. Alurnya sederhana dan statusnya selalu terlihat.</p>
          <ol className="steps">
            <li className="step"><span className="no">Langkah 1</span><div className="ic" style={{ background: "var(--yellow)" }}><ParticipantIcon name="user" /></div><h3>Buat akun</h3><p>Daftar dengan email, lalu lengkapi data diri dan alamat tempat tinggalmu.</p></li>
            <li className="step"><span className="no">Langkah 2</span><div className="ic" style={{ background: "var(--pink)" }}><ParticipantIcon name="flag" /></div><h3>Pilih lomba</h3><p>Baca tema, ketentuan, dan jadwal. Klik daftar selagi periode masih dibuka.</p></li>
            <li className="step"><span className="no">Langkah 3</span><div className="ic" style={{ background: "#CFE0FB" }}><ParticipantIcon name="upload" /></div><h3>Unggah karya</h3><p>Kirim poster dalam format JPG, PNG, atau PDF sebelum tenggat lomba.</p></li>
            <li className="step"><span className="no">Langkah 4</span><div className="ic" style={{ background: "#CFE8D1" }}><ParticipantIcon name="trophy" /></div><h3>Pantau status</h3><p>Lihat status verifikasi dan catatan revisi dari panitia di dashboard-mu.</p></li>
          </ol>
        </div>
      </section>

      <section className="s landing-competitions" aria-labelledby="competitions-title">
        <div className="wrap">
          <div className="shead">
            <div><span className="eyebrow">Sedang berlangsung</span><h2 id="competitions-title">Kompetisi pilihan</h2><p>Lomba yang sedang membuka pendaftaran dan yang akan segera dimulai.</p></div>
          </div>
          <div className="comp-grid">
            {displayedCompetitions.map((competition, index) => {
              const status = competitionStatus(competition);
              const image = mediaUrl(competition.gambar) ?? `/images/kreasiwarga/poster-${index + 1}.jpg`;
              const content = (
                <>
                  <div className="cover">
                    <img src={image} alt={`Poster lomba ${competition.nama}`} loading="lazy" />
                    <span className={`badge ${status.opens ? "b-open" : "b-soon"}`}>{status.opens ? "Pendaftaran dibuka" : status.label.split(" · ")[0]}</span>
                  </div>
                  <div className="body">
                    <span className="cat">{competition.kategori ?? "Poster digital"}</span>
                    <h3>{competition.nama}</h3>
                    <p>{competition.deskripsi}</p>
                    <div className="meta">
                      <span><ParticipantIcon name="calendar" />{status.opens ? `Pendaftaran sampai ${dateLabel(competition.batas_pendaftaran)}` : status.label}</span>
                      <span><ParticipantIcon name="users" />{Number(competition.peserta ?? 0).toLocaleString("id-ID")} peserta</span>
                    </div>
                  </div>
                </>
              );
              return status.opens ? (
                <Link
                  className="comp landing-comp is-open"
                  href={user ? `/lomba/${competition.slug}/daftar` : "/daftar-akun"}
                  aria-label={`Daftar lomba ${competition.nama}`}
                  key={competition.slug}
                >
                  {content}
                </Link>
              ) : (
                <article className="comp landing-comp" key={competition.slug}>{content}</article>
              );
            })}
          </div>
        </div>
      </section>

      <section className="s showcase" aria-labelledby="wall-title">
        <div className="wrap">
          <div className="shead">
            <div><span className="eyebrow">Galeri warga</span><h2 id="wall-title">Dinding karya warga</h2><p>Karya yang sudah diverifikasi panitia.</p></div>
            {works.length ? <Link className="btn btn-secondary" href="/galeri">Lihat semua karya <ParticipantIcon name="arrow" /></Link> : null}
          </div>
          {works.length ? (
            <div className="wall">
              {works.map((work, index) => (
                <figure className={`polaroid t${(index % 3) + 1}`} key={work.id}>
                  <span className="tape" aria-hidden="true" />
                  {work.peringkat ? <span className="win">Juara {work.peringkat}</span> : null}
                  <Link href={`/galeri/${work.id}`} aria-label={`Lihat karya ${work.judul}`}>
                    <img src={mediaUrl(work.file_poster) ?? ""} alt={`Poster ${work.judul} karya ${work.nama_peserta}`} loading="lazy" />
                  </Link>
                  <figcaption className="cap"><b>{work.judul}</b>{work.nama_peserta}</figcaption>
                </figure>
              ))}
            </div>
          ) : (
            <div className="empty">
              <span className="big">Belum ada karya di galeri</span>
              <p>Karya terverifikasi akan tampil di sini setelah dipilih panitia.</p>
              <Link className="btn btn-primary btn-sm" href={user ? "/karya/unggah" : "/daftar-akun"}>Ikut kompetisi</Link>
            </div>
          )}
        </div>
      </section>

      <section aria-labelledby="cta-title" style={{ paddingTop: 72 }}>
        <div className="wrap">
          <div className="cta-box">
            <svg className="doodle" width="60" height="60" viewBox="0 0 60 60" style={{ right: "30%", top: 16, color: "var(--yellow)" }} aria-hidden="true">
              <path d="m30 3 6 18 19 1-15 11 5 19-15-12-15 12 5-19L5 22l19-1z" fill="none" stroke="currentColor" strokeWidth="3" />
            </svg>
            <h2 id="cta-title">Punya ide? Lingkunganmu menunggu karyamu.</h2>
            <Link className="btn btn-secondary" href={user ? "/karya/unggah" : "/daftar-akun"}>Daftar &amp; ikut lomba <ParticipantIcon name="arrow" /></Link>
          </div>
        </div>
      </section>
    </>
  );
}

async function renderPage(segments: string[], params: SearchParams, user: AppUser | null) {
  const route = `/${segments.join("/")}`;

  if (route === "/") {
    return landing(user);
  }

  if (route === "/masuk") {
    if (user) redirect(hasPanitiaAccess(user) ? "/panitia/dashboard" : "/beranda");
    const next = value(params, "next");
    return (
      <>
        <h1>Masuk ke KreasiWarga</h1>
        <p className="muted">Satu form untuk peserta dan panitia.</p>
        <ActionForm intent="login" className="form-stack">
          <input type="hidden" name="next" value={next} />
          <AuthField label="Email" name="email" type="email" autoComplete="email" />
          <AuthField label="Kata sandi" name="password" type="password" autoComplete="current-password" />
          <button className="btn btn-primary btn-block" type="submit">Masuk <ParticipantIcon name="arrow" /></button>
        </ActionForm>
        <p className="auth-switch">Belum punya akun? <Link href="/daftar-akun">Daftar sebagai peserta</Link></p>
      </>
    );
  }

  if (route === "/daftar-akun") {
    if (user) redirect(hasPanitiaAccess(user) ? "/panitia/dashboard" : "/beranda");
    const rts = await query<{ id: number; nama: string; kode: string }>(
      "SELECT id, nama, kode FROM rts WHERE aktif = TRUE ORDER BY nama",
    );
    return (
      <>
        <h1>Buat akun peserta</h1>
        <p className="muted">Daftar untuk mengunggah satu karya lomba.</p>
        <ActionForm intent="register" className="form-stack">
          <AuthField label="Nama" name="name" autoComplete="name" />
          <AuthField label="Email" name="email" type="email" autoComplete="email" />
          <div>
            <label className="f" htmlFor="rt_id">RT<span aria-hidden="true" style={{ color: "var(--orange-deep)" }}> *</span></label>
            <select className="input" id="rt_id" name="rt_id" required defaultValue="">
              <option value="">Pilih RT tempat tinggal</option>
              {rts.map((rt) => (
                <option value={rt.id} key={rt.id}>
                  {rt.nama}{rt.kode !== rt.nama ? ` (${rt.kode})` : ""}
                </option>
              ))}
            </select>
            {rts.length === 0 ? <p className="field-err" role="status">Pilihan RT belum tersedia. Silakan hubungi panitia.</p> : null}
          </div>
          <AuthField label="Kata sandi" name="password" type="password" autoComplete="new-password" />
          <AuthField label="Ulangi kata sandi" name="password_confirmation" type="password" autoComplete="new-password" />
          <button className="btn btn-primary btn-block" type="submit">Buat akun <ParticipantIcon name="arrow" /></button>
        </ActionForm>
        <p className="auth-switch">Sudah punya akun? <Link href="/masuk">Masuk</Link></p>
      </>
    );
  }

  if (route === "/galeri") {
    const page = currentPage(params);
    const works = await query<Work>(
      `SELECT k.*, u.name AS participant_name
         FROM karya k JOIN users u ON u.id = k.user_id
        WHERE k.status = 'diverifikasi'
        ORDER BY k.created_at DESC
        LIMIT 13 OFFSET $1`,
      [(page - 1) * 12],
    );
    const hasNext = works.length > 12;
    return <section className="kw-stack"><h1>Galeri karya warga</h1>{await workList(works.slice(0, 12))}<Pagination path="/galeri" page={page} hasNext={hasNext} /></section>;
  }

  if (segments[0] === "galeri" && segments.length === 2) {
    const [work] = await query<Work>(
      `SELECT k.*, u.name AS participant_name
         FROM karya k JOIN users u ON u.id = k.user_id
        WHERE k.id = $1 AND k.status = 'diverifikasi' LIMIT 1`,
      [Number(segments[1])],
    );
    if (!work) notFound();
    const createdAt = dateInstant(work.created_at);
    return (
      <article className="kw-card kw-work-detail">
        <div className="kw-work-art">
          <img className="kw-poster" src={`/karya/${work.id}/poster`} alt={`Poster ${work.judul}`} />
        </div>
        <section className="kw-work-info" aria-label="Informasi karya">
          <span className="kw-work-eyebrow">Detail karya warga</span>
          <h1>{work.judul}</h1>
          <table className="kw-work-meta" aria-label="Informasi karya">
            <tbody>
              <tr>
                <th scope="row">Pembuat</th>
                <td>{work.participant_name ?? work.nama_peserta}</td>
              </tr>
              <tr>
                <th scope="row">Tanggal unggah</th>
                <td><time dateTime={createdAt.toISOString()}>{dateLabel(work.created_at)}</time></td>
              </tr>
              {work.peringkat ? (
                <tr>
                  <th scope="row">Penghargaan</th>
                  <td><span className="kw-work-rank">Juara {work.peringkat}</span></td>
                </tr>
              ) : null}
            </tbody>
          </table>
          <div className="kw-work-description">
            <h2>Deskripsi karya</h2>
            <p>{work.deskripsi || "Tidak ada deskripsi untuk karya ini."}</p>
          </div>
          <Link className="kw-button secondary" href="/galeri">← Kembali ke galeri</Link>
        </section>
      </article>
    );
  }

  if (route === "/pemenang") {
    const winners = await query<Work>(
      `SELECT k.*, u.name AS participant_name
         FROM karya k JOIN users u ON u.id = k.user_id
        WHERE k.peringkat IS NOT NULL AND k.diumumkan_pada IS NOT NULL
        ORDER BY k.peringkat`,
    );
    return (
      <section className="kw-stack">
        <h1>Pemenang</h1>
        {winners.length ? winners.map((winner) => (
          <article className="kw-card" key={winner.id}>
            <p>Peringkat {winner.peringkat}</p><h2>{winner.judul}</h2><p>{winner.participant_name}</p>
            <Link href={`/galeri/${winner.id}`}>Lihat karya</Link>
          </article>
        )) : <div className="kw-card">Belum ada pemenang yang diumumkan.</div>}
      </section>
    );
  }

  if (route === "/pengumuman") {
    const page = currentPage(params);
    const category = value(params, "kategori");
    const allowed = ["umum", "jadwal", "hasil"];
    const selected = allowed.includes(category) ? category : "";
    const announcements = await query<Announcement>(
      `SELECT * FROM pengumuman
        WHERE dipublikasi = TRUE AND ($1::text = '' OR kategori = $1)
        ORDER BY disematkan DESC, created_at DESC
        LIMIT 11 OFFSET $2`,
      [selected, (page - 1) * 10],
    );
    const hasNext = announcements.length > 10;
    const categories: Record<string, string> = {
      umum: "Umum",
      jadwal: "Jadwal",
      hasil: "Hasil lomba",
    };
    return (
      <>
        <header className="ph">
          <div>
            <span className="eyebrow">Pengumuman</span>
            <h1>Kabar dari panitia</h1>
            <p>Jadwal, hasil lomba, dan informasi penting untuk warga.</p>
          </div>
          <nav className="chips" aria-label="Saring pengumuman">
            <Link className="chip" href="/pengumuman" aria-pressed={!selected}>Semua</Link>
            {allowed.map((item) => (
              <Link className="chip" href={`/pengumuman?kategori=${item}`} aria-pressed={selected === item} key={item}>
                {categories[item]}
              </Link>
            ))}
          </nav>
        </header>
        <section className="panel" aria-label="Daftar pengumuman">
          {announcements.length ? announcements.slice(0, 10).map((item) => {
            const createdAt = dateInstant(item.created_at);
            const month = new Intl.DateTimeFormat("id-ID", {
              month: "short",
              timeZone: "Asia/Jakarta",
            }).format(createdAt);
            const day = new Intl.DateTimeFormat("id-ID", {
              day: "2-digit",
              timeZone: "Asia/Jakarta",
            }).format(createdAt);
            const categoryClass = item.kategori === "hasil"
              ? "b-ok"
              : item.kategori === "jadwal"
                ? "b-review"
                : "b-draft";

            return (
              <article className={`ann${item.disematkan ? " pinned" : ""}`} key={item.id}>
                <div className="date" aria-hidden="true"><small>{month}</small><b>{day}</b></div>
                <div>
                  {item.disematkan ? <span className="badge b-soon" style={{ marginBottom: 8 }}>Disematkan</span> : null}
                  <h3>{item.judul}</h3>
                  <p style={{ whiteSpace: "pre-line" }}>{item.isi}</p>
                  <div className="m">
                    <span className={`badge ${categoryClass}`}>{categories[item.kategori] ?? "Umum"}</span>
                    <span>{item.penulis || "Panitia"} · <time dateTime={createdAt.toISOString()}>{dateLabel(item.created_at)}</time></span>
                  </div>
                </div>
              </article>
            );
          }) : <div className="panel-b"><p className="muted">Belum ada pengumuman.</p></div>}
        </section>
        <Pagination path="/pengumuman" page={page} hasNext={hasNext} filters={selected ? { kategori: selected } : {}} />
      </>
    );
  }

  if (route === "/beranda" || route === "/karya/unggah" || route === "/notifikasi" || route === "/riwayat" || route === "/profil" ||
      (segments[0] === "lomba" && segments[2] === "daftar")) {
    const participant = await requireUser("peserta", route);
    if (route === "/beranda") {
      const [works, notifications, history, announcements, competitions] = await Promise.all([
        query<Work>("SELECT * FROM karya WHERE user_id = $1 ORDER BY created_at DESC LIMIT 5", [participant.id]),
        query<{ id: number; pesan: string; dibaca: boolean; created_at: Date }>(
          "SELECT * FROM notifikasi WHERE user_id = $1 ORDER BY created_at DESC LIMIT 4",
          [participant.id],
        ),
        query<{ id: number; aksi: string; keterangan: string; created_at: Date }>(
          "SELECT * FROM riwayat WHERE user_id = $1 ORDER BY created_at DESC LIMIT 5",
          [participant.id],
        ),
        query<Announcement>(
          "SELECT * FROM pengumuman WHERE dipublikasi = TRUE ORDER BY disematkan DESC, created_at DESC LIMIT 3",
        ),
        getCompetitions(participant.rt_id),
      ]);
      const today = new Intl.DateTimeFormat("id-ID", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "Asia/Jakarta",
      }).format(new Date());
      const dashboardCompetitions = competitions.length ? competitions : [fallbackCompetitions[0]];
      const announcementCategories: Record<string, string> = {
        umum: "Umum",
        jadwal: "Jadwal",
        hasil: "Hasil lomba",
      };

      return (
        <>
          <section className="welcome">
            <div>
              <span className="eyebrow">{today}</span>
              <h1>Halo, {participant.name}!</h1>
              <p>Kelola karya lomba dan pantau aktivitasmu.</p>
              <div className="cta">
                <Link className="btn btn-primary" href="/karya/unggah">
                  Unggah karya <ParticipantIcon name="arrow" />
                </Link>
                <Link className="btn btn-secondary" href="/profil">Edit profil</Link>
              </div>
            </div>
          </section>

          <section className="participant-competitions" aria-labelledby="competitions-title">
            <div className="shead">
              <div>
                <span className="eyebrow">Sedang berlangsung</span>
                <h2 id="competitions-title">Kompetisi pilihan</h2>
                <p>Lomba yang sedang membuka pendaftaran dan yang akan segera dimulai.</p>
              </div>
            </div>
            <div className="participant-comp-grid">
              {dashboardCompetitions.map((item, index) => {
                const status = competitionStatus(item);
                const poster = mediaUrl(item.gambar) ?? `/images/kreasiwarga/poster-${index + 1}.jpg`;
                const content = (
                  <>
                    <div className="cover">
                      <img src={poster} width="768" height="1024" alt={`Ilustrasi poster lomba ${item.nama}`} loading="lazy" />
                      <span className={`badge ${status.opens ? "b-open" : "b-soon"}`}>{status.label}</span>
                    </div>
                    <div className="body">
                      <div className="meta">
                        <span><ParticipantIcon name="calendar" />{dateLabel(item.batas_pendaftaran)}</span>
                        {item.cakupan === "semua" ? (
                          <span><ParticipantIcon name="pin" />Semua RT</span>
                        ) : (
                          <span><ParticipantIcon name="users" />{Number(item.peserta ?? 0).toLocaleString("id-ID")} peserta</span>
                        )}
                      </div>
                      <span className="cat">{item.kategori || "Kompetisi warga"}</span>
                      <h3>{item.nama}</h3>
                      <p>{item.deskripsi || item.tagline || "Ikuti kompetisi dan bagikan ide kreatifmu."}</p>
                      {status.opens ? (
                        <span className="comp-action">Ikuti lomba <ParticipantIcon name="arrow" /></span>
                      ) : null}
                    </div>
                  </>
                );

                return status.opens ? (
                  <Link
                    className="comp comp-featured is-open"
                    href={`/lomba/${item.slug}/daftar`}
                    aria-label={`Daftar lomba ${item.nama}`}
                    key={item.slug}
                  >
                    {content}
                  </Link>
                ) : (
                  <article className="comp comp-featured" key={item.slug}>{content}</article>
                );
              })}
            </div>
          </section>

          <section className="panel" aria-labelledby="dashboard-ann-title">
            <div className="panel-h">
              <h2 id="dashboard-ann-title">Pengumuman terbaru</h2>
              <Link href="/pengumuman">Lihat semua</Link>
            </div>
            {announcements.length ? announcements.map((item) => {
              const createdAt = dateInstant(item.created_at);
              const month = new Intl.DateTimeFormat("id-ID", {
                month: "short",
                timeZone: "Asia/Jakarta",
              }).format(createdAt);
              const day = new Intl.DateTimeFormat("id-ID", {
                day: "2-digit",
                timeZone: "Asia/Jakarta",
              }).format(createdAt);
              const categoryClass = item.kategori === "hasil"
                ? "b-ok"
                : item.kategori === "jadwal"
                  ? "b-review"
                  : "b-draft";

              return (
                <article className={`ann${item.disematkan ? " pinned" : ""}`} key={item.id}>
                  <div className="date" aria-hidden="true"><small>{month}</small><b>{day}</b></div>
                  <div>
                    {item.disematkan ? <span className="badge b-soon" style={{ marginBottom: 8 }}>Disematkan</span> : null}
                    <h3>{item.judul}</h3>
                    <p>{item.isi.length > 140 ? `${item.isi.slice(0, 137)}...` : item.isi}</p>
                    <div className="m">
                      <span className={`badge ${categoryClass}`}>{announcementCategories[item.kategori] ?? "Umum"}</span>
                      <span>{item.penulis || "Panitia"} · <time dateTime={createdAt.toISOString()}>{dateLabel(item.created_at)}</time></span>
                    </div>
                  </div>
                </article>
              );
            }) : <div className="panel-b"><p className="muted">Belum ada pengumuman.</p></div>}
          </section>

          <section className="panel" aria-labelledby="dashboard-works-title">
            <div className="panel-h">
              <h2 id="dashboard-works-title">Karya saya</h2>
              <Link href="/riwayat">Lihat riwayat</Link>
            </div>
            <div className="panel-b">
              {works.length ? (
                <div className="dashboard-feed">
                  {works.map((work) => (
                    <article className="dashboard-feed-item" key={work.id}>
                      <span className="dashboard-feed-icon"><ParticipantIcon name="folder" /></span>
                      <div>
                        <b>{work.judul}</b>
                        <p>Status: {work.status}{work.catatan_panitia ? ` · ${work.catatan_panitia}` : ""}</p>
                        <small>{dateLabel(work.created_at)}</small>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="kw-inline">
                  <p className="muted">Belum ada karya yang dikirim.</p>
                  <Link className="btn btn-primary btn-sm" href="/karya/unggah">Unggah karya</Link>
                </div>
              )}
            </div>
          </section>

          <div className="cols">
            <section className="panel">
              <div className="panel-h">
                <h2>Notifikasi terbaru</h2>
                <Link href="/notifikasi">Lihat semua</Link>
              </div>
              <div className="panel-b">
                <div className="dashboard-feed">
                  {notifications.length ? notifications.map((item) => (
                    <article className={`dashboard-feed-item${item.dibaca ? "" : " is-unread"}`} key={item.id}>
                      <span className="dashboard-feed-icon"><ParticipantIcon name="bell" /></span>
                      <div>
                        <p>{item.pesan}</p>
                        <small>{dateLabel(item.created_at)}</small>
                      </div>
                    </article>
                  )) : <p className="muted">Belum ada notifikasi.</p>}
                </div>
                {notifications.some((item) => !item.dibaca) ? (
                  <ActionForm intent="notifications-read">
                    <button className="btn btn-secondary btn-sm" type="submit">Tandai semua dibaca</button>
                  </ActionForm>
                ) : null}
              </div>
            </section>

            <section className="panel">
              <div className="panel-h">
                <h2>Riwayat terbaru</h2>
                <Link href="/riwayat">Lihat semua</Link>
              </div>
              <div className="panel-b">
                <div className="dashboard-feed">
                  {history.length ? history.map((item) => (
                    <article className="dashboard-feed-item" key={item.id}>
                      <span className="dashboard-feed-icon"><ParticipantIcon name="folder" /></span>
                      <div>
                        <b>{item.aksi.replace(/_/g, " ").replace(/^\w/, (letter) => letter.toLocaleUpperCase("id-ID"))}</b>
                        <p>{item.keterangan}</p>
                        <small>{dateLabel(item.created_at)}</small>
                      </div>
                    </article>
                  )) : <p className="muted">Belum ada aktivitas.</p>}
                </div>
              </div>
            </section>
          </div>
        </>
      );
    }

    if (route === "/karya/unggah" || (segments[0] === "lomba" && segments[2] === "daftar")) {
      const slug = segments[0] === "lomba" ? segments[1] : "";
      const availableCompetitions = await getCompetitions(participant.rt_id);
      let competition: Competition | undefined;
      if (slug) {
        const [storedCompetition] = await query<Competition>(
            `SELECT l.id, l.slug, l.nama, l.tagline, l.deskripsi, l.kategori, l.gambar,
                    l.batas_pendaftaran, l.cakupan, l.status
               FROM lombas l LEFT JOIN lomba_rt lr ON lr.lomba_id = l.id
              WHERE l.slug = $1 AND l.status = 'aktif'
                AND l.batas_pendaftaran >= CURRENT_TIMESTAMP
                AND (l.cakupan = 'semua' OR lr.rt_id = $2)
              LIMIT 1`,
            [slug, participant.rt_id],
          );
        competition = storedCompetition ?? fallbackCompetitions.find((item) => item.slug === slug);
      } else {
        competition = availableCompetitions[0] ?? fallbackCompetitions[0];
      }
      if (slug && !competition) notFound();
      const [work] = await query<Work>(
        `SELECT * FROM karya
          WHERE user_id = $1 AND (($2::bigint IS NULL AND lomba_id IS NULL) OR lomba_id = $2)
          LIMIT 1`,
        [participant.id, competition?.id ?? null],
      );
      const competitionImage = mediaUrl(competition?.gambar) ?? "/images/kreasiwarga/poster-1.jpg";
      return (
        <section className="submission-layout" aria-label="Formulir pendaftaran lomba">
          <aside className="submission-info-card" aria-label="Informasi lomba">
            <figure className="submission-cover">
              <img src={competitionImage} width="768" height="1024" alt={`Poster ${competition?.nama ?? "lomba"}`} />
            </figure>
            <div className="submission-info">
              <span className="submission-info-label">Informasi lomba</span>
              <h1>{competition?.nama ?? "Pendaftaran Karya"}</h1>
              <div className="submission-description">
                <strong>Deskripsi Lomba</strong>
                <p>{competition?.deskripsi || competition?.tagline || "Unggah karya terbaikmu untuk mengikuti lomba ini."}</p>
              </div>
              {competition ? (
                <>
                  <div className="submission-period">
                    <span className="submission-period-icon"><ParticipantIcon name="calendar" /></span>
                    <span>
                      Periode Pendaftaran
                      <strong>
                        {competition.buka_pendaftaran ? `${dateLabel(competition.buka_pendaftaran)} – ` : "Dibuka sampai "}
                        {dateLabel(competition.batas_pendaftaran)}
                      </strong>
                    </span>
                  </div>
                  <div className="submission-rules">
                    <strong>Detail / Ketentuan</strong>
                    <div className="submission-rule-grid">
                      <div><span>Kategori:</span><b>{competition.kategori || "Poster"}</b></div>
                      <div><span>Format File:</span><b>JPG / JPEG / PNG</b></div>
                      <div><span>Maks. Ukuran:</span><b>10 MB</b></div>
                    </div>
                  </div>
                </>
              ) : null}
            </div>
          </aside>

          <section className="submission-form-card" aria-labelledby="submission-form-title">
            <div className="submission-form-heading">
              <h2 id="submission-form-title">Formulir Pendaftaran Karya</h2>
              <p>Mohon lengkapi seluruh data di bawah ini.</p>
            </div>
            {work && work.status !== "menunggu" ? (
              <div className="submission-locked" role="status">
                <div className="submission-locked-heading">
                  <strong>{work.judul}</strong>
                  <StatusBadge status={work.status} />
                </div>
                <p>{work.deskripsi}</p>
                {work.catatan_panitia ? <p><b>Catatan panitia:</b> {work.catatan_panitia}</p> : null}
                <p className="muted">Karya hanya dapat diganti saat status Menunggu.</p>
              </div>
            ) : (
              <ActionForm
                intent="upload"
                returnTo={slug ? `/lomba/${slug}/daftar` : "/karya/unggah"}
                className="submission-form"
              >
                {competition?.id ? <input type="hidden" name="lomba_id" value={competition.id} /> : availableCompetitions.length ? (
                  <div>
                    <label className="f" htmlFor="lomba_id">Pilih lomba <span aria-hidden="true" style={{ color: "var(--orange-deep)" }}>*</span></label>
                    <select className="input" id="lomba_id" name="lomba_id" required defaultValue="">
                      <option value="">Pilih lomba</option>
                      {availableCompetitions.map((item) => <option key={item.id} value={item.id ?? ""}>{item.nama}</option>)}
                    </select>
                  </div>
                ) : null}
                <FormField
                  label="Nama peserta *"
                  name="nama_peserta"
                  required
                  defaultValue={work?.nama_peserta ?? participant.name}
                />
                <FormField label="Judul *" name="judul" required defaultValue={work?.judul} />
                <FormTextArea label="Deskripsi *" name="deskripsi" required rows={4} defaultValue={work?.deskripsi} />
                <div className="submission-file-field">
                  <label className="submission-file-label" htmlFor="poster">
                    File poster (JPG/JPEG/PNG, maks 10 MB) <span aria-hidden="true">*</span>
                  </label>
                  <label className="submission-dropzone">
                    <ParticipantIcon name="upload" />
                    <span>Tarik &amp; lepas file poster di sini, atau klik untuk memilih</span>
                    <span className="submission-file-button">Pilih File</span>
                    <small>JPG / JPEG / PNG · Maksimal 10 MB</small>
                    <input
                      id="poster"
                      name="poster"
                      type="file"
                      accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                      required
                    />
                  </label>
                </div>
                <button className="btn btn-primary btn-block submission-submit" type="submit">
                  Kirim karya <ParticipantIcon name="arrow" />
                </button>
                <p className="submission-required-note">* Wajib diisi</p>
              </ActionForm>
            )}
          </section>
        </section>
      );
    }

    if (route === "/notifikasi") {
      const page = currentPage(params);
      const notifications = await query<{ id: number; pesan: string; dibaca: boolean; created_at: Date }>(
        "SELECT * FROM notifikasi WHERE user_id = $1 ORDER BY created_at DESC LIMIT 11 OFFSET $2",
        [participant.id, (page - 1) * 10],
      );
      return <section className="kw-stack"><h1>Notifikasi</h1>{notifications.slice(0, 10).map((item) => <article className="kw-card" key={item.id}><p>{item.pesan}</p><small>{dateLabel(item.created_at)} · {item.dibaca ? "Dibaca" : "Belum dibaca"}</small></article>)}{notifications.slice(0, 10).some((item) => !item.dibaca) ? <ActionForm intent="notifications-read"><button className="kw-button" type="submit">Tandai semua dibaca</button></ActionForm> : null}<Pagination path="/notifikasi" page={page} hasNext={notifications.length > 10} /></section>;
    }

    if (route === "/riwayat") {
      const page = currentPage(params);
      const [history, totalRows] = await Promise.all([
        query<{ id: number; aksi: string; keterangan: string; created_at: Date }>(
          "SELECT * FROM riwayat WHERE user_id = $1 ORDER BY created_at DESC LIMIT 11 OFFSET $2",
          [participant.id, (page - 1) * 10],
        ),
        query<{ count: number }>(
          "SELECT COUNT(*)::int AS count FROM riwayat WHERE user_id = $1",
          [participant.id],
        ),
      ]);
      return (
        <>
          <header className="ph">
            <div>
              <span className="eyebrow">Peserta</span>
              <h1>Riwayat aktivitas</h1>
              <p>Aktivitas akun dan karya.</p>
            </div>
          </header>
          <section className="history-page" aria-labelledby="history-title">
            <div className="history-heading">
              <div>
                <h2 id="history-title">Aktivitas terbaru</h2>
                <p>Catatan aktivitas akun dan karya Anda.</p>
              </div>
              <span className="history-count">{Number(totalRows[0]?.count ?? 0).toLocaleString("id-ID")} aktivitas</span>
            </div>
            <div className="history-list">
              {history.length ? history.slice(0, 10).map((item) => {
                const timestamp = dateInstant(item.created_at);
                const action = item.aksi.replace(/_/g, " ").replace(/^\w/, (letter) => letter.toLocaleUpperCase("id-ID"));
                return (
                  <article className="history-card" key={item.id}>
                    <div className="history-timeline">
                      <div className="history-icon"><ParticipantIcon name="folder" /></div>
                    </div>
                    <div className="history-content">
                      <div className="history-card-top">
                        <strong>{participant.name}</strong>
                        <time dateTime={timestamp.toISOString()}>{relativeDateLabel(item.created_at)}</time>
                      </div>
                      <span className="history-action">{action}</span>
                      <p>{item.keterangan || "Tidak ada keterangan tambahan."}</p>
                      <small>{new Intl.DateTimeFormat("id-ID", {
                        dateStyle: "medium",
                        timeStyle: "short",
                        timeZone: "Asia/Jakarta",
                      }).format(timestamp)}</small>
                    </div>
                  </article>
                );
              }) : (
                <div className="history-empty">
                  <ParticipantIcon name="folder" />
                  <h3>Belum ada riwayat aktivitas</h3>
                  <p>Aktivitas akun dan karya Anda akan tercatat di sini.</p>
                </div>
              )}
            </div>
          </section>
          <Pagination path="/riwayat" page={page} hasNext={history.length > 10} />
        </>
      );
    }

    const [profileStats] = await query<{ created_at: Date | null; work_count: number }>(
      `SELECT u.created_at,
              (SELECT COUNT(*)::int FROM karya WHERE user_id = u.id) AS work_count
         FROM users u
        WHERE u.id = $1`,
      [participant.id],
    );
    const initials = participant.name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toLocaleUpperCase("id-ID") ?? "")
      .join("");
    const profileImage = mediaUrl(participant.foto_profil);
    const joinedDate = profileStats?.created_at
      ? new Intl.DateTimeFormat("id-ID", { month: "short", year: "numeric", timeZone: "Asia/Jakarta" })
        .format(dateInstant(profileStats.created_at))
      : "-";

    return (
      <>
        <header className="ph">
          <div>
            <span className="eyebrow">Peserta</span>
            <h1>Profil</h1>
            <p>Perbarui nama, email, foto, dan kata sandi.</p>
          </div>
        </header>
        <div className="prof">
          <aside className="panel prof-card" aria-label="Ringkasan akun">
            <div className="avatar lg">
              {profileImage ? <img src={profileImage} width="96" height="96" alt={`Foto profil ${participant.name}`} /> : initials}
            </div>
            <h2>{participant.name}</h2>
            <p className="muted">{participant.email}</p>
            <div className="mini">
              <div><strong>{joinedDate}</strong>Bergabung</div>
              <div><strong>{Number(profileStats?.work_count ?? 0).toLocaleString("id-ID")}</strong>Karya</div>
            </div>
          </aside>
          <div className="profile-forms">
            <ActionForm intent="profile-update" returnTo="/profil" className="panel">
              <div className="panel-h"><h2>Data akun</h2></div>
              <div className="panel-b form-grid">
                <FormField label="Nama" name="name" required defaultValue={participant.name} />
                <FormField label="Email" name="email" type="email" required defaultValue={participant.email} />
                <label className="full">Foto profil (JPG/PNG/WebP, maks 2 MB)<input name="foto" type="file" accept=".jpg,.jpeg,.png,.webp" /></label>
              </div>
              <div className="panel-f">
                <button className="btn btn-primary" type="submit">Simpan profil</button>
              </div>
            </ActionForm>

            <ActionForm intent="password-update" returnTo="/profil" className="panel">
              <div className="panel-h"><h2>Ubah kata sandi</h2></div>
              <div className="panel-b form-grid">
                <FormField label="Kata sandi lama" name="password_lama" type="password" required />
                <FormField label="Kata sandi baru" name="password_baru" type="password" required />
                <FormField label="Ulangi kata sandi baru" name="password_baru_confirmation" type="password" required />
              </div>
              <div className="panel-f">
                <button className="btn btn-primary" type="submit">Ubah kata sandi</button>
              </div>
            </ActionForm>
          </div>
        </div>
      </>
    );
  }

  if (segments[0] === "panitia") {
    if (route === "/panitia") {
      redirect("/panitia/dashboard");
    }

    const staff = await requireUser("panitia", route);
    if (route === "/panitia/dashboard" || route === "/panitia/karya") {
      const page = currentPage(params);
      const status = value(params, "status");
      const search = value(params, "q");
      const selectedCompetition = route === "/panitia/karya" ? value(params, "lomba") : "";
      const parsedCompetitionId = Number(selectedCompetition);
      const competitionId = /^\d+$/.test(selectedCompetition) && Number.isSafeInteger(parsedCompetitionId)
        ? parsedCompetitionId
        : null;
      const pageSize = route === "/panitia/dashboard" ? 8 : 12;
      const works = await query<Work>(
        `SELECT k.*, u.name AS participant_name, u.email AS participant_email, l.nama AS competition_name
           FROM karya k
           JOIN users u ON u.id = k.user_id
           LEFT JOIN lombas l ON l.id = k.lomba_id
          WHERE ($1::text = '' OR k.status = $1)
            AND ($2::text = '' OR k.judul ILIKE '%' || $2 || '%' OR k.nama_peserta ILIKE '%' || $2 || '%')
            AND ($3::bigint IS NULL OR k.lomba_id = $3)
          ORDER BY k.created_at DESC
          LIMIT $4 OFFSET $5`,
        [status, search, competitionId, pageSize + 1, (page - 1) * pageSize],
      );
      if (route === "/panitia/dashboard") {
        const [[counts], dailyUploads] = await Promise.all([
          query<{
            participants: number;
            works: number;
            menunggu: number;
            ditinjau: number;
            diverifikasi: number;
            ditolak: number;
          }>(
            `SELECT (SELECT COUNT(*)::int FROM users WHERE role = 'peserta') AS participants,
                    (SELECT COUNT(*)::int FROM karya) AS works,
                    (SELECT COUNT(*)::int FROM karya WHERE status = 'menunggu') AS menunggu,
                    (SELECT COUNT(*)::int FROM karya WHERE status = 'ditinjau') AS ditinjau,
                    (SELECT COUNT(*)::int FROM karya WHERE status = 'diverifikasi') AS diverifikasi,
                    (SELECT COUNT(*)::int FROM karya WHERE status = 'ditolak') AS ditolak`,
          ),
          query<{ day: string; count: number }>(
            `WITH days AS (
               SELECT generate_series(CURRENT_DATE - 13, CURRENT_DATE, INTERVAL '1 day')::date AS day
             ), uploads AS (
               SELECT created_at::date AS day, COUNT(*)::int AS count
                 FROM karya
                WHERE created_at >= CURRENT_DATE - 13
                GROUP BY created_at::date
             )
             SELECT TO_CHAR(days.day, 'YYYY-MM-DD') AS day, COALESCE(uploads.count, 0)::int AS count
               FROM days LEFT JOIN uploads ON uploads.day = days.day
              ORDER BY days.day`,
          ),
        ]);
        const statuses = [
          ["menunggu", "Belum Ditinjau", counts?.menunggu ?? 0, "#FACC15"],
          ["ditinjau", "Sedang Ditinjau", counts?.ditinjau ?? 0, "#4F8FEF"],
          ["diverifikasi", "Lolos", counts?.diverifikasi ?? 0, "#65A66B"],
          ["ditolak", "Tidak Lolos", counts?.ditolak ?? 0, "#F97316"],
        ] as const;
        const totalWorks = counts?.works ?? 0;
        const reviewedCount = (counts?.diverifikasi ?? 0) + (counts?.ditolak ?? 0);
        const donutTotal = Math.max(1, statuses.reduce((total, [, , count]) => total + count, 0));
        let donutStart = 0;
        const donutSegments = statuses.map(([, , count, color]) => {
          const end = donutStart + count / donutTotal * 100;
          const segment = `${color} ${donutStart}% ${end}%`;
          donutStart = end;
          return segment;
        }).join(",");
        const maxDailyUploads = Math.max(1, ...dailyUploads.map((day) => day.count));
        const chartPoints = dailyUploads.map((day, index) => {
          const x = dailyUploads.length === 1 ? 320 : index * 640 / (dailyUploads.length - 1);
          const y = 150 - day.count / maxDailyUploads * 150;
          return `${x.toFixed(2)},${y.toFixed(2)}`;
        }).join(" ");
        const dashboardLink = (nextStatus: string) => {
          const searchParams = new URLSearchParams();
          if (nextStatus) searchParams.set("status", nextStatus);
          if (search) searchParams.set("q", search);
          const queryString = searchParams.toString();
          return queryString ? `/panitia/dashboard?${queryString}` : "/panitia/dashboard";
        };

        return (
          <>
            <PageHeader
              eyebrow={staff.role === "rw" ? "Pengurus RW" : "Panitia"}
              title="Monitoring & Tinjauan Karya"
              text="Pantau statistik unggahan dan evaluasi karya peserta kompetisi."
            />
            <section className="monitor-stats">
              <article className="monitor-stat">
                <span>Total Peserta</span><strong>{(counts?.participants ?? 0).toLocaleString("id-ID")}</strong><small>{totalWorks.toLocaleString("id-ID")} karya masuk</small>
              </article>
              <article className="monitor-stat">
                <span>Karya Masuk</span><strong>{totalWorks.toLocaleString("id-ID")}</strong><small>Semua status karya</small>
              </article>
              <article className="monitor-stat monitor-stat-warning">
                <span>Perlu Ditinjau</span><strong>{(counts?.menunggu ?? 0).toLocaleString("id-ID")}</strong><small>Karya menunggu tinjauan</small>
              </article>
              <article className="monitor-stat monitor-stat-success">
                <span>Sudah Ditinjau</span><strong>{reviewedCount.toLocaleString("id-ID")}</strong><small>Karya selesai ditinjau</small>
              </article>
            </section>
            <section className="monitor-grid">
              <article className="panel monitor-chart">
                <div className="panel-h"><h2>Tren Unggahan Karya Harian</h2><small>14 hari terakhir</small></div>
                <div className="panel-b">
                  <svg viewBox="0 0 640 150" role="img" aria-label="Grafik tren unggahan karya 14 hari terakhir">
                    <defs>
                      <linearGradient id="uploadArea" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#F97316" stopOpacity=".32" />
                        <stop offset="100%" stopColor="#F97316" stopOpacity=".03" />
                      </linearGradient>
                    </defs>
                    <polygon points={`0,150 ${chartPoints} 640,150`} fill="url(#uploadArea)" />
                    <polyline points={chartPoints} fill="none" stroke="#EA580C" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <div className="monitor-chart-labels">
                    {dailyUploads.map((day) => (
                      <span key={day.day}>{new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "Asia/Jakarta" }).format(dateInstant(`${day.day}T12:00:00`))}</span>
                    ))}
                  </div>
                </div>
              </article>
              <article className="panel monitor-status">
                <div className="panel-h"><h2>Status Penilaian Karya</h2></div>
                <div className="panel-b">
                  <div className="monitor-donut" style={{ background: `conic-gradient(${donutSegments})` }}>
                    <span><strong>{totalWorks.toLocaleString("id-ID")}</strong>Karya</span>
                  </div>
                  <div className="monitor-legend">
                    {statuses.map(([status, label, count]) => (
                      <span key={status}><i className={`status-${status}`} />{label}<b>{count.toLocaleString("id-ID")}</b></span>
                    ))}
                  </div>
                </div>
              </article>
            </section>
            <section className="panel monitor-table">
              <div className="panel-h">
                <div><h2>Daftar Karya Terbaru untuk Ditinjau</h2><small>{totalWorks.toLocaleString("id-ID")} karya ditemukan</small></div>
                <Link href="/panitia/karya">Lihat semua</Link>
              </div>
              <form method="get" action="/panitia/dashboard" className="monitor-filter">
                <input className="input" type="search" name="q" defaultValue={search} placeholder="Cari nama peserta atau karya" />
                {status ? <input type="hidden" name="status" value={status} /> : null}
                <div className="monitor-tabs">
                  <Link href={dashboardLink("")} className={!status ? "is-active" : undefined}>Semua ({totalWorks})</Link>
                  {statuses.map(([statusValue, label, count]) => (
                    <Link key={statusValue} href={dashboardLink(statusValue)} className={status === statusValue ? "is-active" : undefined}>
                      {label} ({count})
                    </Link>
                  ))}
                </div>
                <button type="submit" className="btn btn-secondary btn-sm">Cari</button>
              </form>
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Karya</th><th>Peserta</th><th>Unggah</th><th>Status</th><th>Aksi</th></tr></thead>
                  <tbody>
                    {works.slice(0, pageSize).map((work) => (
                      <tr key={work.id}>
                        <td><div className="monitor-work"><img src={`/karya/${work.id}/poster`} width="48" height="48" alt={`Poster ${work.judul}`} loading="lazy" /><span><b>{work.judul}</b><small>{work.nama_peserta}</small></span></div></td>
                        <td>{work.participant_name}</td>
                        <td>{new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(dateInstant(work.created_at))}</td>
                        <td><StatusBadge status={work.status} /></td>
                        <td><Link className="btn btn-secondary btn-sm" href={`/panitia/karya/${work.id}`}>Tinjau karya</Link></td>
                      </tr>
                    ))}
                    {!works.length ? <tr><td colSpan={5}>Tidak ada karya yang sesuai.</td></tr> : null}
                  </tbody>
                </table>
              </div>
              <Pagination path={route} page={page} hasNext={works.length > pageSize} filters={{ ...(status ? { status } : {}), ...(search ? { q: search } : {}) }} />
            </section>
          </>
        );
      }

      const competitions = await query<{ id: number; nama: string }>(
        "SELECT id, nama FROM lombas ORDER BY created_at DESC, nama",
      );
      return (
        <>
          <PageHeader eyebrow="Panitia" title="Karya peserta" text="Filter dan tinjau karya." />
          <form method="get" action="/panitia/karya" className="filter-bar">
            <label className="grow"><span className="sr-only">Cari nama atau judul</span><input className="input" type="search" name="q" defaultValue={search} placeholder="Cari nama atau judul" /></label>
            <div>
              <label className="f" htmlFor="work-status">Status</label>
              <select id="work-status" className="input" name="status" defaultValue={status}>
                <option value="">Semua status</option>
                {["menunggu", "ditinjau", "diverifikasi", "ditolak"].map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </div>
            <div>
              <label className="f" htmlFor="work-competition">Lomba</label>
              <select id="work-competition" className="input" name="lomba" defaultValue={competitionId?.toString() ?? ""}>
                <option value="">Semua lomba</option>
                {competitions.map((competition) => <option key={competition.id} value={competition.id}>{competition.nama}</option>)}
              </select>
            </div>
            <button className="btn btn-primary btn-sm" type="submit">Terapkan</button>
          </form>
          <section className="panel">
            <div className="table-wrap">
              <table>
                <thead><tr><th>Peserta</th><th>Judul</th><th>Lomba</th><th>Status</th><th>Aksi</th></tr></thead>
                <tbody>
                  {works.slice(0, pageSize).map((work) => (
                    <tr key={work.id}>
                      <td>{work.nama_peserta}</td><td>{work.judul}</td><td>{work.competition_name ?? "—"}</td><td><StatusBadge status={work.status} /></td>
                      <td><Link className="btn btn-secondary btn-sm" href={`/panitia/karya/${work.id}`}>Tinjau</Link></td>
                    </tr>
                  ))}
                  {!works.length ? <tr><td colSpan={5}>Tidak ada karya.</td></tr> : null}
                </tbody>
              </table>
            </div>
          </section>
          <Pagination path={route} page={page} hasNext={works.length > pageSize} filters={{ ...(status ? { status } : {}), ...(search ? { q: search } : {}), ...(competitionId ? { lomba: String(competitionId) } : {}) }} />
        </>
      );
    }

    if (segments[1] === "karya" && segments.length === 3) {
      const [work] = await query<Work>(
        `SELECT k.*, u.name AS participant_name, u.email AS participant_email
           FROM karya k JOIN users u ON u.id = k.user_id
          WHERE k.id = $1`,
        [Number(segments[2])],
      );
      if (!work) notFound();
      if (work.status === "menunggu") {
        await query("UPDATE karya SET status = 'ditinjau', updated_at = CURRENT_TIMESTAMP WHERE id = $1", [work.id]);
        await createNotification(work.user_id, "Karyamu sedang ditinjau oleh panitia.");
        await recordActivity(staff.id, "ubah_status", `Mengubah status karya ${work.judul} menjadi ditinjau.`);
      }
      return (
        <>
          <PageHeader eyebrow="Panitia" title={work.judul} text={work.nama_peserta} />
          <section className="karya-review">
            <div className="karya-review-poster">
              <img src={`/karya/${work.id}/poster`} width="768" height="1024" alt={`Poster ${work.judul}`} loading="lazy" />
            </div>
            <div className="karya-review-info">
              <section className="panel">
                <div className="panel-b">
                  <div className="karya-review-heading"><span className="eyebrow">Detail karya</span><StatusBadge status={work.status} /></div>
                  <h2>{work.judul}</h2>
                  <p>{work.deskripsi}</p>
                </div>
              </section>
              <section className="panel">
                <div className="panel-b">
                  <h3>Hasil Deteksi AI</h3>
                  <p>Status Deteksi: <strong>{work.ai_status || "menunggu"}</strong></p>
                  <p>AI Confidence: <strong>{work.ai_status === "selesai" && work.ai_skor !== null ? `${(work.ai_skor * 100).toFixed(2)}%` : "Belum tersedia"}</strong></p>
                </div>
              </section>
              <section className="panel">
                <div className="panel-b">
                  <ActionForm intent="work-status" returnTo={route} className="form-stack">
                    <input type="hidden" name="work_id" value={work.id} />
                    <label className="f">Status
                      <select className="input" name="status" defaultValue={work.status}>
                        {["menunggu", "ditinjau", "diverifikasi", "ditolak"].map((item) => <option key={item} value={item}>{item}</option>)}
                      </select>
                    </label>
                    <FormTextArea label="Catatan panitia" name="catatan_panitia" defaultValue={work.catatan_panitia ?? ""} />
                    <button className="btn btn-primary" type="submit">Simpan status</button>
                  </ActionForm>
                </div>
              </section>
            </div>
          </section>
        </>
      );
    }

    if (route === "/panitia/ai-detector") {
      const page = currentPage(params);
      const works = await query<Work>(
        `SELECT k.*, u.name AS participant_name FROM karya k
           JOIN users u ON u.id = k.user_id
          ORDER BY k.ai_skor DESC NULLS LAST, k.created_at DESC LIMIT 13 OFFSET $1`,
        [(page - 1) * 12],
      );
      return (
        <>
          <PageHeader eyebrow="Panitia" title="AI Detector" text="Urutan berdasarkan skor tertinggi." />
          <section className="panel">
            <div className="table-wrap">
              <table>
                <thead><tr><th>Karya</th><th>Status</th><th>Skor</th><th>Perlu cek</th></tr></thead>
                <tbody>
                  {works.slice(0, 12).map((work) => (
                    <tr key={work.id}>
                      <td><Link href={`/panitia/karya/${work.id}`}>{work.judul}</Link><small>{work.participant_name}</small></td>
                      <td>{work.ai_status}</td><td>{work.ai_skor ?? "—"}</td><td>{work.perlu_cek_ai ? "Ya" : "Tidak"}</td>
                    </tr>
                  ))}
                  {!works.length ? <tr><td colSpan={4}>Belum ada karya.</td></tr> : null}
                </tbody>
              </table>
            </div>
          </section>
          <Pagination path={route} page={page} hasNext={works.length > 12} />
        </>
      );
    }

    if (route === "/panitia/kandidat") {
      const page = currentPage(params);
      const candidates = await query<Work>(
        `SELECT k.*, u.name AS participant_name FROM karya k
           JOIN users u ON u.id = k.user_id
          WHERE k.status = 'diverifikasi' ORDER BY k.created_at DESC LIMIT 13 OFFSET $1`,
        [(page - 1) * 12],
      );
      return (
        <>
          <PageHeader eyebrow="Panitia" title="Kandidat" text="Pilih karya yang akan dipertimbangkan sebagai pemenang." />
          <section className="panel">
            <div className="table-wrap">
              <table>
                <thead><tr><th>Karya</th><th>Peserta</th><th>Kandidat</th><th>Aksi</th></tr></thead>
                <tbody>
                  {candidates.slice(0, 12).map((work) => (
                    <tr key={work.id}>
                      <td>{work.judul}</td><td>{work.participant_name}</td><td>{work.is_kandidat ? "Ya" : "Tidak"}</td>
                      <td>
                        <ActionForm intent="candidate-toggle">
                          <input type="hidden" name="work_id" value={work.id} />
                          <button className="btn btn-secondary btn-sm" type="submit">{work.is_kandidat ? "Lepas" : "Pilih"}</button>
                        </ActionForm>
                      </td>
                    </tr>
                  ))}
                  {!candidates.length ? <tr><td colSpan={4}>Belum ada karya diverifikasi.</td></tr> : null}
                </tbody>
              </table>
            </div>
          </section>
          <Pagination path={route} page={page} hasNext={candidates.length > 12} />
        </>
      );
    }

    if (route === "/panitia/pemenang") {
      const candidates = await query<Work>(
        `SELECT k.*, u.name AS participant_name FROM karya k
           JOIN users u ON u.id = k.user_id
          WHERE k.status = 'diverifikasi' AND k.is_kandidat = TRUE
          ORDER BY k.created_at DESC`,
      );
      const winners = await query<Work>(
        `SELECT k.*, u.name AS participant_name FROM karya k
           JOIN users u ON u.id = k.user_id
          WHERE k.peringkat IS NOT NULL ORDER BY k.peringkat`,
      );
      return (
        <>
          <PageHeader eyebrow="Panitia" title="Pemenang" text="Pilih tepat tiga kandidat." />
          <section className="panel">
            <div className="panel-b">
              <ActionForm intent="winners-save" className="form-stack">
                {[1, 2, 3].map((rank) => (
                  <label className="f" key={rank} htmlFor={`winner-rank-${rank}`}>Peringkat {rank}
                    <select className="input" id={`winner-rank-${rank}`} name="peringkat" required defaultValue="">
                      <option value="" disabled>Pilih kandidat</option>
                      {candidates.map((work) => <option value={work.id} key={work.id}>{work.judul} — {work.participant_name}</option>)}
                    </select>
                  </label>
                ))}
                <button className="btn btn-primary" type="submit">Simpan pemenang</button>
              </ActionForm>
            </div>
          </section>
          <section className="panel">
            <div className="panel-h"><h2>Pemenang saat ini</h2></div>
            <div className="panel-b">
              {winners.length ? winners.map((winner) => <p key={winner.id}>Peringkat {winner.peringkat} — {winner.judul}{winner.diumumkan_pada ? " (dipublikasikan)" : ""}</p>) : <p>Belum dipilih.</p>}
              {winners.length === 3 ? <ActionForm intent="winners-publish"><button className="btn btn-primary" type="submit">Publikasikan pemenang</button></ActionForm> : null}
            </div>
          </section>
        </>
      );
    }

    if (route === "/panitia/pengumuman") {
      const page = currentPage(params);
      const editingId = Number(value(params, "edit"));
      const pageReturnTo = page > 1 ? `${route}?page=${page}` : route;
      const announcements = await query<Announcement>(
        "SELECT * FROM pengumuman ORDER BY created_at DESC LIMIT 11 OFFSET $1",
        [(page - 1) * 10],
      );
      const categories: Record<string, string> = {
        umum: "Umum",
        jadwal: "Jadwal",
        hasil: "Hasil lomba",
      };
      return (
        <>
          <PageHeader eyebrow="Panitia" title="Pengumuman" text="Kelola pengumuman publik." />
          <section className="panel">
            <div className="panel-h"><h2>Buat pengumuman</h2></div>
            <div className="panel-b">
              <ActionForm intent="announcement-save" returnTo={route} className="form-stack announcement-create-form">
                <FormField label="Judul" name="judul" required />
                <FormTextArea label="Isi" name="isi" required />
                <label className="f" htmlFor="announcement-category-new">Kategori
                  <select className="input" id="announcement-category-new" name="kategori">
                    <option value="umum">Umum</option>
                    <option value="jadwal">Jadwal</option>
                    <option value="hasil">Hasil lomba</option>
                  </select>
                </label>
                <div className="announcement-checkboxes">
                  <label className="check"><input name="dipublikasi" type="checkbox" defaultChecked />Publikasikan</label>
                  <label className="check"><input name="disematkan" type="checkbox" />Sematkan</label>
                </div>
                <button className="btn btn-primary" type="submit">Tambah pengumuman</button>
              </ActionForm>
            </div>
          </section>
          <section className="panel" aria-labelledby="announcement-admin-title">
            <div className="panel-h">
              <h2 id="announcement-admin-title">Pengumuman tersimpan</h2>
              <span className="announcement-admin-count">{Math.min(announcements.length, 10)} pengumuman</span>
            </div>
            <div className="panel-b announcement-admin-list">
              {announcements.slice(0, 10).length ? announcements.slice(0, 10).map((item) => (
                <article className="announcement-admin-card" key={item.id}>
                  <div className="announcement-admin-card-main">
                    <div className="announcement-admin-card-head">
                      <div className="announcement-admin-badges">
                        <span className="badge b-review">{categories[item.kategori] ?? "Umum"}</span>
                        <span className={`competition-status ${item.dipublikasi ? "status-active" : "status-draft"}`}>
                          {item.dipublikasi ? "Dipublikasikan" : "Draf"}
                        </span>
                        {item.disematkan ? <span className="badge b-soon">Disematkan</span> : null}
                      </div>
                    </div>
                    <div className="announcement-admin-title-row">
                      <h3>{item.judul}</h3>
                      <div className="announcement-admin-actions">
                        <Link
                          href={`${route}?edit=${item.id}${page > 1 ? `&page=${page}` : ""}`}
                          className="competition-action competition-action-edit"
                        >
                          Edit
                        </Link>
                        <ConfirmActionForm
                          action={submitAction}
                          intent="announcement-delete"
                          returnTo={pageReturnTo}
                          confirmTitle="Hapus pengumuman?"
                          confirmActionLabel="Ya, hapus pengumuman"
                          confirmMessage={`Pengumuman “${item.judul}” akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.`}
                        >
                          <input type="hidden" name="announcement_id" value={item.id} />
                          <button className="competition-action competition-action-delete" type="submit">Hapus</button>
                        </ConfirmActionForm>
                      </div>
                    </div>
                    <p className="announcement-admin-body">{item.isi}</p>
                    <div className="announcement-admin-meta">
                      <span>{item.penulis || "Panitia"}</span>
                      <span aria-hidden="true">·</span>
                      <time dateTime={dateInstant(item.created_at).toISOString()}>{dateLabel(item.created_at)}</time>
                    </div>
                  </div>
                  {editingId === item.id ? (
                    <div className="announcement-edit-panel">
                      <div className="announcement-edit-heading">
                        <h4>Edit pengumuman</h4>
                        <Link href={pageReturnTo} className="btn btn-secondary btn-sm">Batal</Link>
                      </div>
                      <ActionForm intent="announcement-save" returnTo={pageReturnTo} className="form-stack announcement-edit-form">
                          <input type="hidden" name="announcement_id" value={item.id} />
                          <FormField label="Judul" name="judul" required defaultValue={item.judul} />
                          <FormTextArea label="Isi" name="isi" required defaultValue={item.isi} />
                          <label className="f" htmlFor={`announcement-category-${item.id}`}>Kategori
                            <select
                              className="input"
                              id={`announcement-category-${item.id}`}
                              name="kategori"
                              defaultValue={item.kategori}
                            >
                              <option value="umum">Umum</option>
                              <option value="jadwal">Jadwal</option>
                              <option value="hasil">Hasil lomba</option>
                            </select>
                          </label>
                          <div className="announcement-checkboxes">
                            <label className="check"><input name="dipublikasi" type="checkbox" defaultChecked={item.dipublikasi} />Publikasikan</label>
                            <label className="check"><input name="disematkan" type="checkbox" defaultChecked={item.disematkan} />Sematkan</label>
                          </div>
                          <button className="btn btn-primary btn-sm" type="submit">Simpan perubahan</button>
                      </ActionForm>
                    </div>
                  ) : null}
                </article>
              )) : <p className="muted">Belum ada pengumuman.</p>}
            </div>
          </section>
          <Pagination path={route} page={page} hasNext={announcements.length > 10} />
        </>
      );
    }

    if (route === "/panitia/notifikasi" || route === "/panitia/riwayat") {
      const page = currentPage(params);
      const table = route.endsWith("notifikasi") ? "notifikasi" : "riwayat";
      const rows = table === "notifikasi"
        ? await query<{ id: number; user_id: number; pesan: string; created_at: Date; name: string; total_count: number }>(
            `SELECT n.id, n.user_id, n.pesan, n.created_at, u.name, COUNT(*) OVER()::int AS total_count
               FROM notifikasi n JOIN users u ON u.id = n.user_id
               ORDER BY n.created_at DESC LIMIT 13 OFFSET $1`,
            [(page - 1) * 12],
          )
        : await query<{ id: number; user_id: number; aksi: string; keterangan: string; created_at: Date; name: string; total_count: number }>(
            `SELECT r.id, r.user_id, r.aksi, r.keterangan, r.created_at, u.name, COUNT(*) OVER()::int AS total_count
               FROM riwayat r JOIN users u ON u.id = r.user_id
              ORDER BY r.created_at DESC LIMIT 13 OFFSET $1`,
            [(page - 1) * 12],
          );
      const totalCount = rows[0]?.total_count ?? 0;
      if (table === "notifikasi") {
        return (
          <>
            <PageHeader eyebrow="Panitia" title="Notifikasi" text="Pantau pembaruan aktivitas dan status karya seluruh peserta." />
            <section className="notification-page">
              <div className="notification-page-heading">
                <div><h2>Aktivitas Terbaru</h2><p>Informasi terbaru dari aktivitas peserta.</p></div>
                <span className="notification-total">{totalCount.toLocaleString("id-ID")} notifikasi</span>
              </div>
              <div className="notification-feed">
                {rows.slice(0, 12).map((row) => "pesan" in row ? (
                  <article className="notification-card" key={row.id}>
                    <div className="notification-icon"><ParticipantIcon name="bell" /></div>
                    <div className="notification-content">
                      <div className="notification-card-top"><strong>{row.name || "Peserta tidak diketahui"}</strong><time>{relativeDateLabel(row.created_at)}</time></div>
                      <p>{row.pesan}</p>
                      <span className="notification-date">{new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(dateInstant(row.created_at))}</span>
                    </div>
                  </article>
                ) : null)}
                {!totalCount ? <div className="notification-empty"><div className="notification-empty-icon"><ParticipantIcon name="bell" /></div><h3>Belum ada notifikasi</h3><p>Notifikasi aktivitas peserta akan muncul di sini.</p></div> : null}
              </div>
            </section>
            <Pagination path={route} page={page} hasNext={rows.length > 12} />
          </>
        );
      }

      return (
        <>
          <PageHeader eyebrow="Panitia" title="Riwayat Aktivitas" text="Pantau seluruh aktivitas yang terjadi di aplikasi KreasiWarga." />
          <section className="history-page">
            <div className="history-heading">
              <div><h2>Aktivitas Terbaru</h2><p>Catatan aktivitas pengguna dan panitia.</p></div>
              <span className="history-count">{totalCount.toLocaleString("id-ID")} aktivitas</span>
            </div>
            <div className="history-list">
              {rows.slice(0, 12).map((row) => "aksi" in row ? (
                <article className="history-card" key={row.id}>
                  <div className="history-timeline"><div className="history-icon"><ParticipantIcon name={row.aksi === "login" ? "user" : row.aksi.includes("status") ? "folder" : row.aksi.includes("kandidat") || row.aksi.includes("pemenang") ? "trophy" : "dashboard"} /></div></div>
                  <div className="history-content">
                    <div className="history-card-top"><strong>{row.name || "Pengguna tidak diketahui"}</strong><time>{relativeDateLabel(row.created_at)}</time></div>
                    <span className="history-action">{row.aksi.replaceAll("_", " ")}</span>
                    <p>{row.keterangan || "Tidak ada keterangan tambahan."}</p>
                    <small>{new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(dateInstant(row.created_at))}</small>
                  </div>
                </article>
              ) : null)}
              {!totalCount ? <div className="history-empty"><ParticipantIcon name="dashboard" /><h3>Belum ada riwayat aktivitas</h3><p>Aktivitas pengguna akan tercatat dan muncul di halaman ini.</p></div> : null}
            </div>
          </section>
          <Pagination path={route} page={page} hasNext={rows.length > 12} />
        </>
      );
    }

    if (route === "/panitia/profil") {
      const [profileStats] = await query<{ created_at: Date | null; competition_count: number }>(
        `SELECT u.created_at,
                (SELECT COUNT(*)::int FROM lombas WHERE dibuat_oleh = u.id) AS competition_count
           FROM users u
          WHERE u.id = $1`,
        [staff.id],
      );
      const initials = staff.name
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toLocaleUpperCase("id-ID") ?? "")
        .join("");
      const profileImage = mediaUrl(staff.foto_profil);
      const joinedDate = profileStats?.created_at
        ? new Intl.DateTimeFormat("id-ID", { month: "short", year: "numeric", timeZone: "Asia/Jakarta" })
          .format(dateInstant(profileStats.created_at))
        : "-";

      return (
        <>
          <header className="ph">
            <div>
              <span className="eyebrow">Panitia</span>
              <h1>Profil</h1>
              <p>Perbarui nama, email, foto, dan kata sandi.</p>
            </div>
          </header>
          <div className="prof">
            <aside className="panel prof-card" aria-label="Ringkasan akun">
              <div className="avatar lg">
                {profileImage ? <img src={profileImage} width="96" height="96" alt={`Foto profil ${staff.name}`} /> : initials}
              </div>
              <h2>{staff.name}</h2>
              <p className="muted">{staff.email}</p>
              <div className="mini">
                <div><strong>{joinedDate}</strong>Bergabung</div>
                <div><strong>{Number(profileStats?.competition_count ?? 0).toLocaleString("id-ID")}</strong>Lomba dibuat</div>
              </div>
            </aside>
            <div className="profile-forms">
              <ActionForm intent="profile-update" returnTo={route} className="panel">
                <div className="panel-h"><h2>Data akun</h2></div>
                <div className="panel-b form-grid">
                  <FormField label="Nama" name="name" required defaultValue={staff.name} />
                  <FormField label="Email" name="email" type="email" required defaultValue={staff.email} />
                  <label className="full">Foto profil (JPG/PNG/WebP, maks 2 MB)<input name="foto" type="file" accept=".jpg,.jpeg,.png,.webp" /></label>
                </div>
                <div className="panel-f">
                  <button className="btn btn-primary" type="submit">Simpan profil</button>
                </div>
              </ActionForm>

              <ActionForm intent="password-update" returnTo={route} className="panel">
                <div className="panel-h"><h2>Ubah kata sandi</h2></div>
                <div className="panel-b form-grid">
                  <FormField label="Kata sandi lama" name="password_lama" type="password" required />
                  <FormField label="Kata sandi baru" name="password_baru" type="password" required />
                  <FormField label="Ulangi kata sandi baru" name="password_baru_confirmation" type="password" required />
                </div>
                <div className="panel-f">
                  <button className="btn btn-primary" type="submit">Ubah kata sandi</button>
                </div>
              </ActionForm>
            </div>
          </div>
        </>
      );
    }

    if (route === "/panitia/lomba") {
      const competitions = await query<Competition>(
        `SELECT l.*, COUNT(DISTINCT k.id)::int AS peserta, u.name AS pembuat_nama,
                STRING_AGG(DISTINCT r.nama, ', ') AS rt_names
           FROM lombas l
           LEFT JOIN karya k ON k.lomba_id = l.id
           LEFT JOIN users u ON u.id = l.dibuat_oleh
           LEFT JOIN lomba_rt lr ON lr.lomba_id = l.id
           LEFT JOIN rts r ON r.id = lr.rt_id
          GROUP BY l.id, u.name ORDER BY l.created_at DESC`,
      );
      return (
        <>
          <PageHeader eyebrow="Panitia" title="Kelola lomba" text="Tambah, lihat, dan kelola kompetisi yang tersedia." />
          <section className="competition-admin">
            <div className="competition-admin-toolbar">
              <div className="competition-admin-count"><strong>{competitions.length}</strong><span>lomba terdaftar</span></div>
              <Link href="/panitia/lomba/tambah" className="btn btn-primary"><ParticipantIcon name="trophy" />Tambah lomba</Link>
            </div>
            <div className="competition-table-panel">
              <div className="competition-table-wrap">
                <table className="competition-table">
                  <thead><tr><th>Nama lomba</th><th>Cakupan</th><th>Batas pendaftaran</th><th>Peserta</th><th>Status</th><th>Pembuat</th><th>Aksi</th></tr></thead>
                  <tbody>
                    {competitions.map((item) => (
                      <tr key={item.id ?? item.slug}>
                        <td data-label="Nama lomba">
                          <div className="competition-name">
                            {item.gambar ? <img src={`/lomba/${item.slug}/cover`} alt={`Poster lomba ${item.nama}`} loading="lazy" /> : <span className="competition-name-placeholder"><ParticipantIcon name="trophy" /></span>}
                            <div><strong>{item.nama}</strong><span>{item.kategori || "Tanpa kategori"}</span></div>
                          </div>
                        </td>
                        <td data-label="Cakupan"><span className={`competition-scope${item.cakupan === "semua" ? " scope-all" : ""}`}>{item.cakupan === "semua" ? "Semua RT" : item.rt_names || "RT tertentu"}</span></td>
                        <td data-label="Batas pendaftaran"><time className="competition-deadline">{dateLabel(item.batas_pendaftaran)}</time></td>
                        <td data-label="Peserta"><span className="competition-participant"><strong>{item.peserta ?? 0}</strong><span>peserta</span></span></td>
                        <td data-label="Status"><span className={`competition-status ${item.status === "aktif" ? "status-active" : item.status === "draft" ? "status-draft" : "status-ended"}`}>{item.status === "aktif" ? "Aktif" : item.status === "draft" ? "Draft" : "Selesai"}</span></td>
                        <td data-label="Pembuat"><span className="competition-maker">{item.pembuat_nama || "Tidak diketahui"}</span></td>
                        <td data-label="Aksi" className="competition-actions">
                          {String(item.dibuat_oleh) === String(staff.id) ? (
                            <>
                              <Link href={`/panitia/lomba/${item.id}/edit`} className="competition-action competition-action-edit">Edit</Link>
                              <ConfirmActionForm
                                action={submitAction}
                                intent="competition-delete"
                                returnTo={route}
                                confirmMessage={`Lomba “${item.nama}” akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.`}
                              >
                                <input type="hidden" name="competition_id" value={item.id ?? ""} />
                                <button className="competition-action competition-action-delete" type="submit">Hapus</button>
                              </ConfirmActionForm>
                            </>
                          ) : <span className="kw-muted">—</span>}
                        </td>
                      </tr>
                    ))}
                    {!competitions.length ? <tr><td colSpan={7}><div className="competition-empty"><ParticipantIcon name="trophy" /><h3>Belum ada lomba</h3><p>Buat lomba baru untuk mulai menerima karya peserta.</p><Link href="/panitia/lomba/tambah" className="btn btn-primary btn-sm">Tambah lomba</Link></div></td></tr> : null}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        </>
      );
    }

    if (route === "/panitia/kelola-panitia" && staff.role === "rw") {
      const page = currentPage(params);
      const members = await query<{ id: number; name: string; email: string; aktif: boolean; rt_nama: string; total_count: number }>(
        `SELECT u.id, u.name, u.email, u.aktif, r.nama AS rt_nama, COUNT(*) OVER()::int AS total_count
           FROM users u LEFT JOIN rts r ON r.id = u.rt_id
          WHERE u.role = 'panitia' ORDER BY u.name LIMIT 16 OFFSET $1`,
        [(page - 1) * 15],
      );
      return (
        <>
          <PageHeader eyebrow="Pengurus RW" title="Kelola panitia" text="Atur akun panitia dan penugasannya ke RT." />
          <section className="competition-admin">
            <div className="competition-admin-toolbar">
              <div className="competition-admin-count"><strong>{(members[0]?.total_count ?? 0).toLocaleString("id-ID")}</strong><span>akun panitia</span></div>
              <Link href="/panitia/kelola-panitia/tambah" className="btn btn-primary"><ParticipantIcon name="users" />Tambah panitia</Link>
            </div>
            <div className="competition-table-panel">
              <div className="competition-table-wrap">
                <table className="competition-table">
                  <thead><tr><th>Nama</th><th>Email</th><th>RT</th><th>Status</th><th>Aksi</th></tr></thead>
                  <tbody>
                    {members.slice(0, 15).map((member) => (
                      <tr key={member.id}>
                        <td data-label="Nama"><strong>{member.name}</strong></td>
                        <td data-label="Email">{member.email}</td>
                        <td data-label="RT">{member.rt_nama || "Belum ditentukan"}</td>
                        <td data-label="Status"><span className={`competition-status ${member.aktif ? "status-active" : "status-ended"}`}>{member.aktif ? "Aktif" : "Nonaktif"}</span></td>
                        <td data-label="Aksi" className="competition-actions">
                          <Link href={`/panitia/kelola-panitia/${member.id}/edit`} className="competition-action competition-action-edit">Edit</Link>
                          <ActionForm intent="staff-toggle" returnTo={route}>
                            <input type="hidden" name="staff_id" value={member.id} />
                            <button className="competition-action competition-action-delete" type="submit">{member.aktif ? "Nonaktifkan" : "Aktifkan"}</button>
                          </ActionForm>
                        </td>
                      </tr>
                    ))}
                    {!members.length ? <tr><td colSpan={5}><div className="competition-empty"><ParticipantIcon name="users" /><h3>Belum ada panitia</h3><p>Tambahkan panitia dan tetapkan RT penugasannya.</p><Link href="/panitia/kelola-panitia/tambah" className="btn btn-primary btn-sm">Tambah panitia</Link></div></td></tr> : null}
                  </tbody>
                </table>
              </div>
            </div>
            <Pagination path={route} page={page} hasNext={members.length > 15} />
          </section>
        </>
      );
    }

    if (route === "/panitia/kelola-panitia/tambah" && staff.role === "rw") {
      const rts = await query<{ id: number; nama: string }>("SELECT id, nama FROM rts WHERE aktif = TRUE ORDER BY nama");
      return (
        <>
          <PageHeader
            eyebrow="Pengurus RW"
            title="Tambah panitia"
            text="Buat akun panitia dan tetapkan RT tempat bertugas."
            actions={<Link href="/panitia/kelola-panitia" className="btn btn-secondary">Kembali</Link>}
          />
          <section className="panel">
            <div className="panel-b">
              <ActionForm intent="staff-create" returnTo={route} className="form-stack">
                <FormField label="Nama" name="name" required />
                <FormField label="Email" name="email" type="email" required />
                <FormField label="Kata sandi" name="password" type="password" required />
                <FormField label="Ulangi kata sandi" name="password_confirmation" type="password" required />
                <label className="f">RT penugasan
                  <select className="input" name="rt_id" required>
                    <option value="">Pilih RT</option>
                    {rts.map((rt) => <option key={rt.id} value={rt.id}>{rt.nama}</option>)}
                    <option value="custom">Masukkan RT lainnya</option>
                  </select>
                </label>
                {!rts.length ? <p className="hint">Belum ada RT aktif. Pilih “Masukkan RT lainnya” untuk menambahkannya.</p> : null}
                <FormField label="Kode RT baru (jika memilih RT lainnya)" name="rt_baru_kode" />
                <button className="btn btn-primary" type="submit">Simpan akun</button>
              </ActionForm>
            </div>
          </section>
        </>
      );
    }

    if (route === "/panitia/lomba/tambah") {
      const rts = await query<{ id: number; nama: string }>(
        `SELECT id, nama FROM rts WHERE aktif = TRUE AND ($1::text = 'rw' OR id = $2) ORDER BY nama`,
        [staff.role, staff.rt_id],
      );
      return (
        <>
          <PageHeader
            eyebrow={staff.role === "rw" ? "Pengurus RW" : "Panitia"}
            title="Tambah lomba"
            text="Lengkapi informasi dan jadwal kompetisi."
            actions={<Link href="/panitia/lomba" className="btn btn-secondary">Batal</Link>}
          />
          <ActionForm intent="competition-create" returnTo={route} className="lomba-form-card">
            <div className="lomba-form-grid">
              <div className="lomba-form-column">
                <section className="lomba-form-panel">
                  <h2>Informasi lomba</h2>
                  <FormField label="Nama lomba" name="nama" required />
                  <FormField label="Tagline" name="tagline" />
                  <FormField label="Kategori" name="kategori" />
                  <FormTextArea label="Deskripsi" name="deskripsi" />
                </section>
                <section className="lomba-form-panel">
                  <h2>Ketentuan lomba</h2>
                  <FormTextArea label="Ketentuan (satu per baris)" name="ketentuan_text" />
                </section>
              </div>
              <div className="lomba-form-column">
                <section className="lomba-form-panel">
                  <h2>Upload Gambar / Cover Lomba</h2>
                  <label className="f">Sampul lomba<input className="input" name="gambar" type="file" accept=".jpg,.jpeg,.png,.webp" /></label>
                </section>
                <section className="lomba-form-panel">
                  <h2>Jadwal Pendaftaran</h2>
                  <FormField label="Waktu buka pendaftaran" name="buka_pendaftaran" type="datetime-local" />
                  <FormField label="Batas pendaftaran" name="batas_pendaftaran" type="datetime-local" required />
                </section>
                <section className="lomba-form-panel">
                  <h2>Cakupan dan status</h2>
                  <label className="f">Cakupan
                    <select className="input" name="cakupan"><option value="semua">Semua RT</option><option value="rt">RT tertentu</option></select>
                  </label>
                  <label className="f">RT penugasan
                    <select className="input" name="rt_id"><option value="">Pilih RT</option>{rts.map((rt) => <option value={rt.id} key={rt.id}>{rt.nama}</option>)}</select>
                  </label>
                  <label className="f">Status
                    <select className="input" name="status"><option value="aktif">Aktif</option><option value="draft">Draft</option><option value="selesai">Selesai</option></select>
                  </label>
                </section>
              </div>
            </div>
            <div className="lomba-form-actions"><button className="btn btn-primary" type="submit">Simpan lomba</button></div>
          </ActionForm>
        </>
      );
    }

    if (segments[1] === "lomba" && segments.length === 4 && segments[3] === "edit") {
      const competitionId = Number(segments[2]);
      const [competition] = await query<Competition & {
        ketentuan: string | string[] | null;
        dibuat_oleh: number | null;
      }>("SELECT * FROM lombas WHERE id = $1 LIMIT 1", [competitionId]);
      if (!competition?.id || String(competition.dibuat_oleh) !== String(staff.id)) {
        notFound();
      }

      let terms = "";
      if (Array.isArray(competition.ketentuan)) {
        terms = competition.ketentuan.join("\n");
      } else if (typeof competition.ketentuan === "string") {
        try {
          const parsed: unknown = JSON.parse(competition.ketentuan);
          terms = Array.isArray(parsed) ? parsed.join("\n") : competition.ketentuan;
        } catch {
          terms = competition.ketentuan;
        }
      }

      const rts = await query<{ id: number; nama: string }>(
        `SELECT id, nama FROM rts WHERE aktif = TRUE AND ($1::text = 'rw' OR id = $2) ORDER BY nama`,
        [staff.role, staff.rt_id],
      );
      return (
        <>
          <PageHeader
            eyebrow={staff.role === "rw" ? "Pengurus RW" : "Panitia"}
            title="Edit lomba"
            text="Perbarui informasi dan jadwal kompetisi."
            actions={<Link href="/panitia/lomba" className="btn btn-secondary">Batal</Link>}
          />
          <ActionForm intent="competition-update" returnTo="/panitia/lomba" className="lomba-form-card">
            <input type="hidden" name="competition_id" value={competition.id} />
            <div className="lomba-form-grid">
              <div className="lomba-form-column">
                <section className="lomba-form-panel">
                  <h2>Informasi lomba</h2>
                  <FormField label="Nama lomba" name="nama" required defaultValue={competition.nama} />
                  <FormField label="Tagline" name="tagline" defaultValue={competition.tagline ?? ""} />
                  <FormField label="Kategori" name="kategori" defaultValue={competition.kategori ?? ""} />
                  <FormTextArea label="Deskripsi" name="deskripsi" defaultValue={competition.deskripsi ?? ""} />
                </section>
                <section className="lomba-form-panel">
                  <h2>Ketentuan lomba</h2>
                  <FormTextArea label="Ketentuan (satu per baris)" name="ketentuan_text" defaultValue={terms} />
                </section>
              </div>
              <div className="lomba-form-column">
                <section className="lomba-form-panel">
                  <h2>Upload Gambar / Cover Lomba</h2>
                  {competition.gambar ? <figure className="lomba-cover-preview"><img src={`/lomba/${competition.slug}/cover`} alt={`Sampul ${competition.nama}`} /><figcaption>Sampul saat ini</figcaption></figure> : null}
                  <label className="f">Sampul lomba baru<input className="input" name="gambar" type="file" accept=".jpg,.jpeg,.png,.webp" /></label>
                </section>
                <section className="lomba-form-panel">
                  <h2>Jadwal Pendaftaran</h2>
                  <FormField label="Waktu buka pendaftaran" name="buka_pendaftaran" type="datetime-local" defaultValue={dateTimeLocalValue(competition.buka_pendaftaran)} />
                  <FormField label="Batas pendaftaran" name="batas_pendaftaran" type="datetime-local" required defaultValue={dateTimeLocalValue(competition.batas_pendaftaran)} />
                </section>
                <section className="lomba-form-panel">
                  <h2>Cakupan dan status</h2>
                  <label className="f">Cakupan
                    <select className="input" name="cakupan" defaultValue={competition.cakupan}><option value="semua">Semua RT</option><option value="rt">RT tertentu</option></select>
                  </label>
                  <label className="f">RT penugasan
                    <select className="input" name="rt_id"><option value="">Pilih RT</option>{rts.map((rt) => <option value={rt.id} key={rt.id}>{rt.nama}</option>)}</select>
                  </label>
                  <label className="f">Status
                    <select className="input" name="status" defaultValue={competition.status}><option value="aktif">Aktif</option><option value="draft">Draft</option><option value="selesai">Selesai</option></select>
                  </label>
                </section>
              </div>
            </div>
            <div className="lomba-form-actions"><button className="btn btn-primary" type="submit">Simpan perubahan</button></div>
          </ActionForm>
        </>
      );
    }

    if (segments[1] === "kelola-panitia" && segments.length === 4 && segments[3] === "edit" && staff.role === "rw") {
      const staffId = Number(segments[2]);
      const [member] = await query<{ id: number; name: string; email: string; rt_id: number | null }>(
        "SELECT id, name, email, rt_id FROM users WHERE id = $1 AND role = 'panitia' LIMIT 1",
        [staffId],
      );
      if (!member) {
        notFound();
      }
      const rts = await query<{ id: number; nama: string }>(
        "SELECT id, nama FROM rts WHERE aktif = TRUE OR id = $1 ORDER BY nama",
        [member.rt_id],
      );
      return (
        <>
          <PageHeader
            eyebrow="Pengurus RW"
            title="Edit panitia"
            text="Perbarui data dan RT penugasan panitia."
            actions={<Link href="/panitia/kelola-panitia" className="btn btn-secondary">Kembali</Link>}
          />
          <section className="panel">
            <div className="panel-b">
              <ActionForm intent="staff-update" returnTo="/panitia/kelola-panitia" className="form-stack">
                <input type="hidden" name="staff_id" value={member.id} />
                <FormField label="Nama" name="name" required defaultValue={member.name} />
                <FormField label="Email" name="email" type="email" required defaultValue={member.email} />
                <label className="f">RT penugasan
                  <select className="input" name="rt_id" required defaultValue={member.rt_id ?? ""}>
                    <option value="">Pilih RT</option>
                    {rts.map((rt) => <option value={rt.id} key={rt.id}>{rt.nama}</option>)}
                    <option value="custom">Masukkan RT lainnya</option>
                  </select>
                </label>
                <FormField label="Kode RT baru (jika memilih RT lainnya)" name="rt_baru_kode" />
                <button className="btn btn-primary" type="submit">Simpan perubahan</button>
              </ActionForm>
            </div>
          </section>
        </>
      );
    }

    return notFound();
  }

  return notFound();
}

export default async function CatchAllPage({
  params,
  searchParams,
}: {
  params: Promise<{ segments?: string[] }>;
  searchParams: Promise<SearchParams>;
}) {
  const [{ segments = [] }, resolvedSearchParams] = await Promise.all([params, searchParams]);
  const user = await currentUser();
  const content = await renderPage(segments, resolvedSearchParams, user);
  const isAuth = segments.length === 1 && ["masuk", "daftar-akun"].includes(segments[0]);
  const route = `/${segments.join("/")}`;
  const participantRoute = user?.role === "peserta" && (
    ["/beranda", "/karya/unggah", "/notifikasi", "/riwayat", "/profil", "/pengumuman"].includes(route) ||
    (segments[0] === "lomba" && segments[2] === "daftar")
  ) ? route : undefined;
  return shell(content, resolvedSearchParams, user, segments.length === 0, isAuth, participantRoute, route);
}
