import mysql from "mysql2/promise";
import bcrypt from "bcryptjs";
import "dotenv/config";

async function seedAdmin() {
  const db = await mysql.createConnection({
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME || "ponpes_db",
  });

  try {
    const username = "adminponpes";
    const password = "PonpesGoDigital123!";
    const nama = "Administrator Pondok";
    const email = "adminponpes@gmail.com";

    const [rows] = await db.execute<any[]>(
      `SELECT id FROM pengguna
       WHERE nama_pengguna = ? OR email = ?`,
      [username, email]
    );

    if (rows.length > 0) {
      console.log("Akun admin sudah tersedia.");
      return;
    }

    const hash = await bcrypt.hash(password, 12);

    await db.execute(
      `INSERT INTO pengguna
      (
        nama_pengguna,
        email,
        kata_sandi,
        nama_lengkap,
        peran,
        aktif
      )
      VALUES (?, ?, ?, ?, 'admin', 1)`,
      [username, email, hash, nama]
    );

    console.log("Akun admin berhasil dibuat.");

    console.log("Username:", username);
    console.log("Password:", password);

  } finally {
    await db.end();
  }
}

seedAdmin().catch((error) => {
  console.error(error);
  process.exit(1);
});