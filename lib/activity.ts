import { query } from "@/lib/db";

export async function recordActivity(
  userId: number,
  action: string,
  description: string,
): Promise<void> {
  await query(
    `INSERT INTO riwayat (user_id, aksi, keterangan, created_at, updated_at)
     VALUES ($1, $2, $3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
    [userId, action, description],
  );
}

export async function createNotification(
  userId: number,
  message: string,
): Promise<void> {
  await query(
    `INSERT INTO notifikasi (user_id, pesan, dibaca, created_at, updated_at)
     VALUES ($1, $2, FALSE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
    [userId, message],
  );
}
