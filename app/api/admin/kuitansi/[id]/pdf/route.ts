import "server-only";

import { NextRequest, NextResponse } from "next/server";
import PDFDocument from "pdfkit";
import { getKuitansiDetail } from "@/app/actions/keuangan/kuitansi";
import { bulan, rupiah } from "@/lib/keuangan/format";

const metodeLabel: Record<string, string> = {
  kaserapay: "KaseraPay (Online)",
  tunai: "Tunai",
  transfer_manual: "Transfer Manual",
};

function formatTanggalWaktu(value: string | Date | null): string {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(date);
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const kuitansiId = Number(id);

    if (!Number.isSafeInteger(kuitansiId) || kuitansiId <= 0) {
      return NextResponse.json(
        { message: "ID kuitansi tidak valid." },
        { status: 400 }
      );
    }

    const detail = await getKuitansiDetail(kuitansiId);

    if (!detail) {
      return NextResponse.json(
        { message: "Kuitansi tidak ditemukan." },
        { status: 404 }
      );
    }

    const pdfBuffer = await new Promise<Buffer>((resolve, reject) => {
      const doc = new PDFDocument({
        size: "A5",
        layout: "landscape",
        margin: 32,
      });

      const chunks: Buffer[] = [];
      doc.on("data", (chunk: Buffer) => chunks.push(chunk));
      doc.on("end", () => resolve(Buffer.concat(chunks)));
      doc.on("error", reject);

      const pageWidth = doc.page.width - 64;

      // Header Lembaga
      doc
        .fontSize(15)
        .font("Helvetica-Bold")
        .text(detail.nama_pondok.toUpperCase(), { align: "center" });
      doc
        .fontSize(11)
        .font("Helvetica")
        .text("KUITANSI PEMBAYARAN RESMI", { align: "center" });

      doc.moveDown(0.5);
      doc
        .moveTo(32, doc.y)
        .lineTo(32 + pageWidth, doc.y)
        .lineWidth(1.5)
        .stroke("#1e293b");
      doc.moveDown(0.7);

      // Info Kuitansi & Santri (2 kolom)
      const topY = doc.y;
      const leftX = 32;
      const rightX = 32 + pageWidth / 2 + 12;

      doc.fontSize(9).font("Helvetica");
      doc.text(`No. Kuitansi   : ${detail.nomor_kuitansi}`, leftX, topY);
      doc.text(`Kode Transaksi : ${detail.kode_transaksi}`, leftX, doc.y + 2);
      doc.text(
        `Tanggal Bayar  : ${formatTanggalWaktu(detail.dibayar_pada ?? detail.diterbitkan_pada)}`,
        leftX,
        doc.y + 2
      );
      doc.text(
        `Metode         : ${metodeLabel[detail.metode] ?? detail.metode}`,
        leftX,
        doc.y + 2
      );

      const leftEndY = doc.y;

      doc.text(`Nama Santri    : ${detail.nama_santri}`, rightX, topY);
      doc.text(`NIS            : ${detail.nis}`, rightX, doc.y + 2);
      doc.text(
        `Kelas          : ${detail.nama_kelas ?? "-"}`,
        rightX,
        doc.y + 2
      );
      doc.text(
        `Petugas        : ${detail.nama_pencatat ?? "Sistem Otomatis"}`,
        rightX,
        doc.y + 2
      );

      doc.y = Math.max(leftEndY, doc.y) + 14;

      // Tabel Rincian
      const colNo = 32;
      const colInv = 58;
      const colJenis = 175;
      const colPeriode = 345;
      const colJumlah = 445;

      const headerY = doc.y;
      doc
        .rect(32, headerY - 4, pageWidth, 18)
        .fill("#f1f5f9");

      doc.fillColor("#0f172a").font("Helvetica-Bold").fontSize(9);
      doc.text("No", colNo + 4, headerY);
      doc.text("No. Tagihan", colInv, headerY);
      doc.text("Jenis Pembayaran", colJenis, headerY);
      doc.text("Periode", colPeriode, headerY);
      doc.text("Jumlah", colJumlah, headerY, {
        width: 32 + pageWidth - colJumlah - 4,
        align: "right",
      });

      doc.y = headerY + 18;
      doc.font("Helvetica").fontSize(9);

      detail.items.forEach((item, index) => {
        const rowY = doc.y;
        const periodeText = item.periode_bulan
          ? `${bulan(item.periode_bulan)} ${item.periode_tahun}`
          : String(item.periode_tahun);

        doc.text(String(index + 1), colNo + 4, rowY);
        doc.text(item.nomor_tagihan, colInv, rowY, { width: 112 });
        doc.text(item.nama_pembayaran, colJenis, rowY, { width: 165 });
        doc.text(periodeText, colPeriode, rowY, { width: 95 });
        doc.text(rupiah(item.jumlah_dibayar), colJumlah, rowY, {
          width: 32 + pageWidth - colJumlah - 4,
          align: "right",
        });

        doc.y = rowY + 16;
      });

      doc
        .moveTo(32, doc.y + 2)
        .lineTo(32 + pageWidth, doc.y + 2)
        .lineWidth(0.8)
        .stroke("#cbd5e1");

      doc.y += 8;
      doc.font("Helvetica-Bold").fontSize(11);
      doc.text("TOTAL DIBAYAR", colPeriode, doc.y);
      doc.text(rupiah(detail.total_bayar), colJumlah, doc.y - 13, {
        width: 32 + pageWidth - colJumlah - 4,
        align: "right",
      });

      doc.moveDown(1.5);
      doc
        .font("Helvetica")
        .fontSize(8)
        .fillColor("#64748b")
        .text(
          "Kuitansi ini diterbitkan secara elektronik oleh sistem dan sah sebagai bukti pembayaran.",
          32,
          doc.y,
          { align: "center", width: pageWidth }
        );

      doc.end();
    });

    const safeFilename = detail.nomor_kuitansi.replace(/[^A-Za-z0-9_-]/g, "");

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="kuitansi-${safeFilename}.pdf"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal membuat kuitansi PDF.";
    return NextResponse.json({ message }, { status: 500 });
  }
}
