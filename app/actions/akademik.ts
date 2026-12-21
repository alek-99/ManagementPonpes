
"use server";

import "server-only";

import  pool  from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import type { ResultSetHeader, RowDataPacket } from "mysql2";

// ======================================================
// TYPES
// ======================================================

type ActionResult = {
  success: boolean;
  message: string;
};

type TahunAjaranInput = {
  nama: string;
  tanggal_mulai: string;
  tanggal_selesai: string;
  aktif?: boolean;
};

type KelasInput = {
  nama: string;
  jenjang?: string;
  wali_kelas?: string;
  aktif?: boolean;
};

type KamarInput = {
  nama_kamar: string;
  gedung?: string;
  kapasitas: number;
  musyrif?: string;
  aktif?: boolean;
};

type SantriInput = {
  pengguna_id?: number | null;
  nis: string;
  nama_lengkap: string;
  jenis_kelamin: "L" | "P";
  tempat_lahir?: string;
  tanggal_lahir?: string;
  alamat?: string;
  no_hp?: string;
  foto?: string;
  kelas_id?: number | null;
  kamar_id?: number | null;
  tahun_masuk?: number | null;
  status?: "aktif" | "cuti" | "lulus" | "keluar";
};

type WaliSantriInput = {
  santri_id: number;
  nama: string;
  hubungan: "ayah" | "ibu" | "wali";
  no_whatsapp: string;
  pekerjaan?: string;
  alamat?: string;
  terima_notifikasi?: boolean;
};

// ======================================================
// HELPERS
// ======================================================

async function authorizeAdmin() {
  await requireRole(["admin"]);
}

function required(value: string, field: string) {
  const result = String(value ?? "").trim();

  if (!result) {
    throw new Error(`${field} wajib diisi.`);
  }

  return result;
}

function optional(value?: string | null) {
  const result = String(value ?? "").trim();
  return result || null;
}

function validId(id: number) {
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new Error("ID tidak valid.");
  }
}

function validDate(date: string, field: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error(`${field} tidak valid.`);
  }

  const parsed = new Date(`${date}T00:00:00`);

  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== date
  ) {
    throw new Error(`${field} tidak valid.`);
  }

  return date;
}

function handleError(error: unknown): ActionResult {
  if (error instanceof Error) {
    return {
      success: false,
      message: error.message,
    };
  }

  return {
    success: false,
    message: "Terjadi kesalahan pada server.",
  };
}

function refreshAkademik() {
  revalidatePath("/admin");
  revalidatePath("/admin/tahun-ajaran");
  revalidatePath("/admin/kelas");
  revalidatePath("/admin/kamar");
  revalidatePath("/admin/santri");
}

// ======================================================
// 1. TAHUN AJARAN
// ======================================================

export async function tambahTahunAjaran(
  input: TahunAjaranInput
): Promise<ActionResult> {
  try {
    await authorizeAdmin();

    const nama = required(input.nama, "Nama tahun ajaran");
    const mulai = validDate(input.tanggal_mulai, "Tanggal mulai");
    const selesai = validDate(input.tanggal_selesai, "Tanggal selesai");

    if (mulai > selesai) {
      throw new Error("Tanggal mulai tidak boleh melebihi tanggal selesai.");
    }

    const aktif = input.aktif ? 1 : 0;

    const connection = await pool.getConnection();

    try {
      await connection.beginTransaction();

      if (aktif) {
        await connection.execute(
          "UPDATE tahun_ajaran SET aktif = 0"
        );
      }

      await connection.execute(
        `INSERT INTO tahun_ajaran
        (nama, tanggal_mulai, tanggal_selesai, aktif)
        VALUES (?, ?, ?, ?)`,
        [nama, mulai, selesai, aktif]
      );

      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }

    refreshAkademik();

    return {
      success: true,
      message: "Tahun ajaran berhasil ditambahkan.",
    };
  } catch (error) {
    return handleError(error);
  }
}

export async function updateTahunAjaran(
  id: number,
  input: TahunAjaranInput
): Promise<ActionResult> {
  try {
    await authorizeAdmin();
    validId(id);

    const nama = required(input.nama, "Nama tahun ajaran");
    const mulai = validDate(input.tanggal_mulai, "Tanggal mulai");
    const selesai = validDate(input.tanggal_selesai, "Tanggal selesai");

    if (mulai > selesai) {
      throw new Error("Tanggal mulai tidak boleh melebihi tanggal selesai.");
    }

    const connection = await pool.getConnection();

    try {
      await connection.beginTransaction();

      if (input.aktif) {
        await connection.execute(
          "UPDATE tahun_ajaran SET aktif = 0"
        );
      }

      const [result] = await connection.execute<ResultSetHeader>(
        `UPDATE tahun_ajaran
         SET nama = ?,
             tanggal_mulai = ?,
             tanggal_selesai = ?,
             aktif = ?
         WHERE id = ?`,
        [nama, mulai, selesai, input.aktif ? 1 : 0, id]
      );

      if (!result.affectedRows) {
        throw new Error("Tahun ajaran tidak ditemukan.");
      }

      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }

    refreshAkademik();

    return {
      success: true,
      message: "Tahun ajaran berhasil diperbarui.",
    };
  } catch (error) {
    return handleError(error);
  }
}

export async function aktifkanTahunAjaran(
  id: number
): Promise<ActionResult> {
  try {
    await authorizeAdmin();
    validId(id);

    const connection = await pool.getConnection();

    try {
      await connection.beginTransaction();

      const [rows] = await connection.execute<RowDataPacket[]>(
        "SELECT id FROM tahun_ajaran WHERE id = ? FOR UPDATE",
        [id]
      );

      if (!rows.length) {
        throw new Error("Tahun ajaran tidak ditemukan.");
      }

      await connection.execute(
        "UPDATE tahun_ajaran SET aktif = 0"
      );

      await connection.execute(
        "UPDATE tahun_ajaran SET aktif = 1 WHERE id = ?",
        [id]
      );

      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }

    refreshAkademik();

    return {
      success: true,
      message: "Tahun ajaran aktif berhasil diubah.",
    };
  } catch (error) {
    return handleError(error);
  }
}

export async function hapusTahunAjaran(
  id: number
): Promise<ActionResult> {
  try {
    await authorizeAdmin();
    validId(id);

    const [result] = await pool.execute<ResultSetHeader>(
      "DELETE FROM tahun_ajaran WHERE id = ? AND aktif = 0",
      [id]
    );

    if (!result.affectedRows) {
      throw new Error(
        "Tahun ajaran tidak ditemukan atau masih aktif."
      );
    }

    refreshAkademik();

    return {
      success: true,
      message: "Tahun ajaran berhasil dihapus.",
    };
  } catch (error) {
    return handleError(error);
  }
}

// ======================================================
// 2. KELAS
// ======================================================

export async function tambahKelas(
  input: KelasInput
): Promise<ActionResult> {
  try {
    await authorizeAdmin();

    const nama = required(input.nama, "Nama kelas");

    await pool.execute(
      `INSERT INTO kelas (nama, jenjang, wali_kelas, aktif)
       VALUES (?, ?, ?, ?)`,
      [
        nama,
        optional(input.jenjang),
        optional(input.wali_kelas),
        input.aktif === false ? 0 : 1,
      ]
    );

    refreshAkademik();

    return {
      success: true,
      message: "Kelas berhasil ditambahkan.",
    };
  } catch (error) {
    return handleError(error);
  }
}

export async function updateKelas(
  id: number,
  input: KelasInput
): Promise<ActionResult> {
  try {
    await authorizeAdmin();
    validId(id);

    const nama = required(input.nama, "Nama kelas");

    const [result] = await pool.execute<ResultSetHeader>(
      `UPDATE kelas
       SET nama = ?, jenjang = ?, wali_kelas = ?, aktif = ?
       WHERE id = ?`,
      [
        nama,
        optional(input.jenjang),
        optional(input.wali_kelas),
        input.aktif === false ? 0 : 1,
        id,
      ]
    );

    if (!result.affectedRows) {
      throw new Error("Kelas tidak ditemukan.");
    }

    refreshAkademik();

    return {
      success: true,
      message: "Data kelas berhasil diperbarui.",
    };
  } catch (error) {
    return handleError(error);
  }
}

export async function ubahStatusKelas(
  id: number,
  aktif: boolean
): Promise<ActionResult> {
  try {
    await authorizeAdmin();
    validId(id);

    const [result] = await pool.execute<ResultSetHeader>(
      "UPDATE kelas SET aktif = ? WHERE id = ?",
      [aktif ? 1 : 0, id]
    );

    if (!result.affectedRows) {
      throw new Error("Kelas tidak ditemukan.");
    }

    refreshAkademik();

    return {
      success: true,
      message: "Status kelas berhasil diperbarui.",
    };
  } catch (error) {
    return handleError(error);
  }
}

export async function hapusKelas(
  id: number
): Promise<ActionResult> {
  try {
    await authorizeAdmin();
    validId(id);

    const [result] = await pool.execute<ResultSetHeader>(
      "DELETE FROM kelas WHERE id = ?",
      [id]
    );

    if (!result.affectedRows) {
      throw new Error("Kelas tidak ditemukan.");
    }

    refreshAkademik();

    return {
      success: true,
      message: "Kelas berhasil dihapus.",
    };
  } catch (error) {
    return handleError(error);
  }
}


// 3. KAMAR
export async function tambahKamar(
  input: KamarInput
): Promise<ActionResult> {
  try {
    await authorizeAdmin();

    const nama = required(input.nama_kamar, "Nama kamar");
    const kapasitas = Number(input.kapasitas);

    if (!Number.isInteger(kapasitas) || kapasitas < 0 || kapasitas > 65535) {
      throw new Error("Kapasitas kamar tidak valid.");
    }

    await pool.execute(
      `INSERT INTO kamar
       (nama_kamar, gedung, kapasitas, musyrif, aktif)
       VALUES (?, ?, ?, ?, ?)`,
      [
        nama,
        optional(input.gedung),
        kapasitas,
        optional(input.musyrif),
        input.aktif === false ? 0 : 1,
      ]
    );

    refreshAkademik();

    return {
      success: true,
      message: "Kamar berhasil ditambahkan.",
    };
  } catch (error) {
    return handleError(error);
  }
}

export async function updateKamar(
  id: number,
  input: KamarInput
): Promise<ActionResult> {
  try {
    await authorizeAdmin();
    validId(id);

    const nama = required(input.nama_kamar, "Nama kamar");
    const kapasitas = Number(input.kapasitas);

    if (!Number.isInteger(kapasitas) || kapasitas < 0 || kapasitas > 65535) {
      throw new Error("Kapasitas kamar tidak valid.");
    }

    const [result] = await pool.execute<ResultSetHeader>(
      `UPDATE kamar
       SET nama_kamar = ?,
           gedung = ?,
           kapasitas = ?,
           musyrif = ?,
           aktif = ?
       WHERE id = ?`,
      [
        nama,
        optional(input.gedung),
        kapasitas,
        optional(input.musyrif),
        input.aktif === false ? 0 : 1,
        id,
      ]
    );

    if (!result.affectedRows) {
      throw new Error("Kamar tidak ditemukan.");
    }

    refreshAkademik();

    return {
      success: true,
      message: "Data kamar berhasil diperbarui.",
    };
  } catch (error) {
    return handleError(error);
  }
}

export async function ubahStatusKamar(
  id: number,
  aktif: boolean
): Promise<ActionResult> {
  try {
    await authorizeAdmin();
    validId(id);

    const [result] = await pool.execute<ResultSetHeader>(
      "UPDATE kamar SET aktif = ? WHERE id = ?",
      [aktif ? 1 : 0, id]
    );

    if (!result.affectedRows) {
      throw new Error("Kamar tidak ditemukan.");
    }

    refreshAkademik();

    return {
      success: true,
      message: "Status kamar berhasil diperbarui.",
    };
  } catch (error) {
    return handleError(error);
  }
}

export async function hapusKamar(
  id: number
): Promise<ActionResult> {
  try {
    await authorizeAdmin();
    validId(id);

    const [result] = await pool.execute<ResultSetHeader>(
      "DELETE FROM kamar WHERE id = ?",
      [id]
    );

    if (!result.affectedRows) {
      throw new Error("Kamar tidak ditemukan.");
    }

    refreshAkademik();

    return {
      success: true,
      message: "Kamar berhasil dihapus.",
    };
  } catch (error) {
    return handleError(error);
  }
}

// ======================================================
// 4. SANTRI
// ======================================================

export async function tambahSantri(
  input: SantriInput
): Promise<ActionResult> {
  try {
    await authorizeAdmin();

    const nis = required(input.nis, "NIS");
    const nama = required(input.nama_lengkap, "Nama lengkap");

    if (!["L", "P"].includes(input.jenis_kelamin)) {
      throw new Error("Jenis kelamin tidak valid.");
    }

    const status = input.status ?? "aktif";

    if (!["aktif", "cuti", "lulus", "keluar"].includes(status)) {
      throw new Error("Status santri tidak valid.");
    }

    const tahunMasuk = input.tahun_masuk ?? null;

    if (
      tahunMasuk !== null &&
      (!Number.isInteger(tahunMasuk) || tahunMasuk < 1901 || tahunMasuk > 2155)
    ) {
      throw new Error("Tahun masuk tidak valid.");
    }

    const tanggalLahir = input.tanggal_lahir
      ? validDate(input.tanggal_lahir, "Tanggal lahir")
      : null;

    const [result] = await pool.execute<ResultSetHeader>(
      `INSERT INTO santri (
        pengguna_id,
        nis,
        nama_lengkap,
        jenis_kelamin,
        tempat_lahir,
        tanggal_lahir,
        alamat,
        no_hp,
        foto,
        kelas_id,
        kamar_id,
        tahun_masuk,
        status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.pengguna_id ?? null,
        nis,
        nama,
        input.jenis_kelamin,
        optional(input.tempat_lahir),
        tanggalLahir,
        optional(input.alamat),
        optional(input.no_hp),
        optional(input.foto),
        input.kelas_id ?? null,
        input.kamar_id ?? null,
        tahunMasuk,
        status,
      ]
    );

    refreshAkademik();

    return {
      success: true,
      message: `Santri berhasil ditambahkan. ID: ${result.insertId}`,
    };
  } catch (error) {
    return handleError(error);
  }
}

export async function updateSantri(
  id: number,
  input: SantriInput
): Promise<ActionResult> {
  try {
    await authorizeAdmin();
    validId(id);

    const nis = required(input.nis, "NIS");
    const nama = required(input.nama_lengkap, "Nama lengkap");

    if (!["L", "P"].includes(input.jenis_kelamin)) {
      throw new Error("Jenis kelamin tidak valid.");
    }

    const status = input.status ?? "aktif";

    if (!["aktif", "cuti", "lulus", "keluar"].includes(status)) {
      throw new Error("Status santri tidak valid.");
    }

    const tahunMasuk = input.tahun_masuk ?? null;

    if (
      tahunMasuk !== null &&
      (!Number.isInteger(tahunMasuk) || tahunMasuk < 1901 || tahunMasuk > 2155)
    ) {
      throw new Error("Tahun masuk tidak valid.");
    }

    const tanggalLahir = input.tanggal_lahir
      ? validDate(input.tanggal_lahir, "Tanggal lahir")
      : null;

    const [result] = await pool.execute<ResultSetHeader>(
      `UPDATE santri SET
        pengguna_id = ?,
        nis = ?,
        nama_lengkap = ?,
        jenis_kelamin = ?,
        tempat_lahir = ?,
        tanggal_lahir = ?,
        alamat = ?,
        no_hp = ?,
        foto = ?,
        kelas_id = ?,
        kamar_id = ?,
        tahun_masuk = ?,
        status = ?
      WHERE id = ?`,
      [
        input.pengguna_id ?? null,
        nis,
        nama,
        input.jenis_kelamin,
        optional(input.tempat_lahir),
        tanggalLahir,
        optional(input.alamat),
        optional(input.no_hp),
        optional(input.foto),
        input.kelas_id ?? null,
        input.kamar_id ?? null,
        tahunMasuk,
        status,
        id,
      ]
    );

    if (!result.affectedRows) {
      throw new Error("Santri tidak ditemukan atau tidak ada perubahan.");
    }

    refreshAkademik();

    return {
      success: true,
      message: "Data santri berhasil diperbarui.",
    };
  } catch (error) {
    return handleError(error);
  }
}

export async function ubahStatusSantri(
  id: number,
  status: "aktif" | "cuti" | "lulus" | "keluar"
): Promise<ActionResult> {
  try {
    await authorizeAdmin();
    validId(id);

    if (!["aktif", "cuti", "lulus", "keluar"].includes(status)) {
      throw new Error("Status santri tidak valid.");
    }

    const [result] = await pool.execute<ResultSetHeader>(
      "UPDATE santri SET status = ? WHERE id = ?",
      [status, id]
    );

    if (!result.affectedRows) {
      throw new Error("Santri tidak ditemukan.");
    }

    refreshAkademik();

    return {
      success: true,
      message: "Status santri berhasil diperbarui.",
    };
  } catch (error) {
    return handleError(error);
  }
}

export async function hapusSantri(
  id: number
): Promise<ActionResult> {
  try {
    await authorizeAdmin();
    validId(id);

    const [result] = await pool.execute<ResultSetHeader>(
      "DELETE FROM santri WHERE id = ?",
      [id]
    );

    if (!result.affectedRows) {
      throw new Error("Santri tidak ditemukan.");
    }

    refreshAkademik();

    return {
      success: true,
      message: "Data santri berhasil dihapus.",
    };
  } catch (error) {
    return handleError(error);
  }
}

// ======================================================
// 5. WALI SANTRI
// ======================================================

export async function tambahWaliSantri(
  input: WaliSantriInput
): Promise<ActionResult> {
  try {
    await authorizeAdmin();

    validId(input.santri_id);

    const nama = required(input.nama, "Nama wali");
    const whatsapp = required(input.no_whatsapp, "Nomor WhatsApp");

    if (!/^62\d{8,15}$/.test(whatsapp)) {
      throw new Error(
        "Nomor WhatsApp harus menggunakan format 628xxxxxxxxxx."
      );
    }

    if (!["ayah", "ibu", "wali"].includes(input.hubungan)) {
      throw new Error("Hubungan wali tidak valid.");
    }

    const [santri] = await pool.execute<RowDataPacket[]>(
      "SELECT id FROM santri WHERE id = ?",
      [input.santri_id]
    );

    if (!santri.length) {
      throw new Error("Santri tidak ditemukan.");
    }

    await pool.execute(
      `INSERT INTO wali_santri (
        santri_id,
        nama,
        hubungan,
        no_whatsapp,
        pekerjaan,
        alamat,
        terima_notifikasi
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        input.santri_id,
        nama,
        input.hubungan,
        whatsapp,
        optional(input.pekerjaan),
        optional(input.alamat),
        input.terima_notifikasi === false ? 0 : 1,
      ]
    );

    refreshAkademik();

    return {
      success: true,
      message: "Wali santri berhasil ditambahkan.",
    };
  } catch (error) {
    return handleError(error);
  }
}

export async function updateWaliSantri(
  id: number,
  input: WaliSantriInput
): Promise<ActionResult> {
  try {
    await authorizeAdmin();
    validId(id);
    validId(input.santri_id);

    const nama = required(input.nama, "Nama wali");
    const whatsapp = required(input.no_whatsapp, "Nomor WhatsApp");

    if (!/^62\d{8,15}$/.test(whatsapp)) {
      throw new Error(
        "Nomor WhatsApp harus menggunakan format 628xxxxxxxxxx."
      );
    }

    if (!["ayah", "ibu", "wali"].includes(input.hubungan)) {
      throw new Error("Hubungan wali tidak valid.");
    }

    const [result] = await pool.execute<ResultSetHeader>(
      `UPDATE wali_santri SET
        santri_id = ?,
        nama = ?,
        hubungan = ?,
        no_whatsapp = ?,
        pekerjaan = ?,
        alamat = ?,
        terima_notifikasi = ?
      WHERE id = ?`,
      [
        input.santri_id,
        nama,
        input.hubungan,
        whatsapp,
        optional(input.pekerjaan),
        optional(input.alamat),
        input.terima_notifikasi === false ? 0 : 1,
        id,
      ]
    );

    if (!result.affectedRows) {
      throw new Error("Wali santri tidak ditemukan.");
    }

    refreshAkademik();

    return {
      success: true,
      message: "Data wali santri berhasil diperbarui.",
    };
  } catch (error) {
    return handleError(error);
  }
}

export async function ubahNotifikasiWali(
  id: number,
  aktif: boolean
): Promise<ActionResult> {
  try {
    await authorizeAdmin();
    validId(id);

    const [result] = await pool.execute<ResultSetHeader>(
      `UPDATE wali_santri
       SET terima_notifikasi = ?
       WHERE id = ?`,
      [aktif ? 1 : 0, id]
    );

    if (!result.affectedRows) {
      throw new Error("Wali santri tidak ditemukan.");
    }

    refreshAkademik();

    return {
      success: true,
      message: "Pengaturan notifikasi berhasil diperbarui.",
    };
  } catch (error) {
    return handleError(error);
  }
}

export async function hapusWaliSantri(
  id: number
): Promise<ActionResult> {
  try {
    await authorizeAdmin();
    validId(id);

    const [result] = await pool.execute<ResultSetHeader>(
      "DELETE FROM wali_santri WHERE id = ?",
      [id]
    );

    if (!result.affectedRows) {
      throw new Error("Wali santri tidak ditemukan.");
    }

    refreshAkademik();

    return {
      success: true,
      message: "Wali santri berhasil dihapus.",
    };
  } catch (error) {
    return handleError(error);
  }
}
