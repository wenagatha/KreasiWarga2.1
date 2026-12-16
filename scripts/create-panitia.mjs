import bcrypt from "bcryptjs";
import pg from "pg";
import { emitKeypressEvents } from "node:readline";

const { Pool } = pg;
const [emailArgument, nameArgument] = process.argv.slice(2);
const email = emailArgument?.trim().toLowerCase();
const name = nameArgument?.trim();

if (!email || !email.includes("@") || !name) {
  console.error('Usage: npm run panitia:create -- "email@example.com" "Nama Panitia"');
  process.exitCode = 1;
} else {
  const password = await promptSecret("Masukkan password panitia: ");
  const confirmation = await promptSecret("Ulangi password: ");

  if (password.length < 8 || password !== confirmation) {
    console.error("Password minimal 8 karakter dan harus sama.");
    process.exitCode = 1;
  } else {
    const schema = process.env.DB_SCHEMA ?? "public";
    if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(schema)) {
      throw new Error("DB_SCHEMA must be a valid PostgreSQL schema identifier.");
    }

    const sslMode = process.env.DB_SSLMODE ?? "prefer";
    if (!["disable", "prefer", "require", "verify-ca", "verify-full"].includes(sslMode)) {
      throw new Error("DB_SSLMODE must be a supported PostgreSQL SSL mode.");
    }

    const connectionString = process.env.DB_URL ?? process.env.DATABASE_URL;
    const pool = new Pool({
      connectionString,
      host: connectionString ? undefined : process.env.DB_HOST ?? "127.0.0.1",
      port: connectionString ? undefined : Number(process.env.DB_PORT ?? 5432),
      database: connectionString ? undefined : process.env.DB_DATABASE ?? "postgres",
      user: connectionString ? undefined : process.env.DB_USERNAME ?? "postgres",
      password: connectionString ? undefined : process.env.DB_PASSWORD,
      ssl: sslMode === "disable"
        ? false
        : { rejectUnauthorized: sslMode === "verify-ca" || sslMode === "verify-full" },
      options: `-c search_path=${schema}`,
    });

    try {
      const duplicate = await pool.query(
        "SELECT id FROM users WHERE LOWER(email) = $1 LIMIT 1",
        [email],
      );
      if (duplicate.rowCount) {
        throw new Error("Email sudah digunakan.");
      }

      await pool.query(
        `INSERT INTO users
           (name, email, password, role, aktif, created_at, updated_at)
         VALUES ($1, $2, $3, 'panitia', TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
        [name, email, await bcrypt.hash(password, Number(process.env.BCRYPT_ROUNDS ?? 12))],
      );
      console.log("Akun panitia berhasil dibuat.");
    } finally {
      await pool.end();
    }
  }
}

async function promptSecret(prompt) {
  if (!process.stdin.isTTY || typeof process.stdin.setRawMode !== "function") {
    throw new Error("Password prompt requires an interactive terminal.");
  }

  emitKeypressEvents(process.stdin);
  process.stdin.setRawMode(true);
  process.stdin.resume();
  process.stdout.write(prompt);

  return new Promise((resolve, reject) => {
    let value = "";
    const onKeypress = (character, key) => {
      if (key?.ctrl && key.name === "c") {
        process.stdin.off("keypress", onKeypress);
        process.stdin.setRawMode(false);
        reject(new Error("Password entry cancelled."));
        return;
      }
      if (key?.name === "return") {
        process.stdout.write("\n");
        process.stdin.off("keypress", onKeypress);
        process.stdin.setRawMode(false);
        resolve(value);
        return;
      }
      if (key?.name === "backspace") {
        value = value.slice(0, -1);
        return;
      }
      if (!key?.ctrl && character) {
        value += character;
      }
    };

    process.stdin.on("keypress", onKeypress);
  });
}
