import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { query } from "@/lib/db";

export type AppUser = {
  id: number;
  name: string;
  email: string;
  role: "peserta" | "panitia" | "rw" | string;
  rt_id: number | null;
  aktif: boolean;
  foto_profil: string | null;
};

type SessionPayload = {
  userId: number;
  expiresAt: number;
};

const cookieName = "kreasiwarga_session";

function optionalCookieSetting(value: string | undefined): string | undefined {
  const normalized = value?.trim();
  return normalized && !/^(?:null|undefined)$/i.test(normalized)
    ? normalized
    : undefined;
}

function signingKey(): Buffer {
  const configuredKey = process.env.NEXTAUTH_SECRET ?? process.env.APP_KEY;
  if (!configuredKey) {
    throw new Error("Set NEXTAUTH_SECRET or APP_KEY before starting Next.js.");
  }

  if (configuredKey.startsWith("base64:")) {
    return Buffer.from(configuredKey.slice(7), "base64");
  }

  return Buffer.from(configuredKey);
}

function sign(value: string): string {
  return createHmac("sha256", signingKey()).update(value).digest("base64url");
}

function serialize(payload: SessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${encoded}.${sign(encoded)}`;
}

function parse(value: string | undefined): SessionPayload | null {
  if (!value) {
    return null;
  }

  const [encoded, suppliedSignature] = value.split(".");
  if (!encoded || !suppliedSignature) {
    return null;
  }

  const expectedSignature = sign(encoded);
  const supplied = Buffer.from(suppliedSignature);
  const expected = Buffer.from(expectedSignature);
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
    return null;
  }

  try {
    const payload = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8"),
    ) as SessionPayload;

    if (
      !Number.isSafeInteger(payload.userId) ||
      !Number.isSafeInteger(payload.expiresAt) ||
      payload.expiresAt <= Date.now()
    ) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}

export async function createSession(
  userId: number,
  remember = false,
): Promise<void> {
  const sessionLifetime = Number(process.env.SESSION_LIFETIME ?? 120);
  const sessionMaxAge = Number.isSafeInteger(sessionLifetime) && sessionLifetime > 0
    ? sessionLifetime * 60
    : 7_200;
  const maxAge = remember ? 5 * 365 * 24 * 60 * 60 : sessionMaxAge;
  const expiresAt = Date.now() + maxAge * 1_000;
  const jar = await cookies();
  const sessionPath = optionalCookieSetting(process.env.SESSION_PATH);
  const sessionDomain = optionalCookieSetting(process.env.SESSION_DOMAIN);

  jar.set(cookieName, serialize({ userId, expiresAt }), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: sessionPath?.startsWith("/") ? sessionPath : "/",
    domain: sessionDomain,
    maxAge,
    expires: new Date(expiresAt),
  });
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  jar.delete(cookieName);
}

export async function currentUser(): Promise<AppUser | null> {
  const jar = await cookies();
  const session = parse(jar.get(cookieName)?.value);
  if (!session) {
    return null;
  }

  const [user] = await query<AppUser>(
    `SELECT id, name, email, role, rt_id, aktif, foto_profil
       FROM users
      WHERE id = $1 AND aktif = TRUE
      LIMIT 1`,
    [session.userId],
  );

  return user ?? null;
}

export async function requireUser(
  expectedRole?: "peserta" | "panitia",
  returnTo = "",
): Promise<AppUser> {
  const user = await currentUser();

  if (!user) {
    redirect(`/masuk?next=${encodeURIComponent(returnTo)}`);
  }

  const isPanitia = user.role === "panitia" || user.role === "rw";
  if (expectedRole === "peserta" && isPanitia) {
    redirect("/panitia/dashboard");
  }
  if (expectedRole === "panitia" && !isPanitia) {
    redirect("/beranda");
  }

  return user;
}

export function hasPanitiaAccess(user: AppUser): boolean {
  return user.aktif && (user.role === "panitia" || user.role === "rw");
}
