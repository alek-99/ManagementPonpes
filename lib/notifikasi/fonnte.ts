import "server-only";

export interface FonnteSendResult {
  success: boolean;
  fonnteId: string | null;
  message: string;
  raw: unknown;
}

export function normalisasiNomorWa(nomor: string): string {
  const digits = nomor.replace(/\D/g, "");
  if (digits.startsWith("0")) {
    return `62${digits.slice(1)}`;
  }
  if (digits.startsWith("8")) {
    return `62${digits}`;
  }
  return digits;
}

export function renderTemplatePesan(
  template: string,
  variables: Record<string, string | number | null | undefined>
): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, key: string) => {
    const val = variables[key];
    return val !== undefined && val !== null ? String(val) : match;
  });
}

export async function kirimPesanFonnte(
  nomorTujuan: string,
  pesan: string
): Promise<FonnteSendResult> {
  const token = process.env.FONNTE_TOKEN?.trim();

  if (!token) {
    return {
      success: false,
      fonnteId: null,
      message: "FONNTE_TOKEN belum dikonfigurasi di .env",
      raw: null,
    };
  }

  const target = normalisasiNomorWa(nomorTujuan);
  if (!target || target.length < 9) {
    return {
      success: false,
      fonnteId: null,
      message: "Nomor WhatsApp tujuan tidak valid.",
      raw: null,
    };
  }

  try {
    const body = new URLSearchParams();
    body.set("target", target);
    body.set("message", pesan);
    body.set("countryCode", "62");

    const response = await fetch("https://api.fonnte.com/send", {
      method: "POST",
      headers: {
        Authorization: token,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: body.toString(),
      cache: "no-store",
    });

    const data = (await response.json().catch(() => null)) as {
      status?: boolean;
      id?: string | string[];
      reason?: string;
      detail?: string;
    } | null;

    const ok = Boolean(response.ok && data && data.status === true);
    const fonnteId = Array.isArray(data?.id)
      ? String(data.id[0] ?? "")
      : data?.id
        ? String(data.id)
        : null;

    return {
      success: ok,
      fonnteId: fonnteId || null,
      message: ok
        ? "Pesan berhasil dikirim via Fonnte."
        : data?.reason || data?.detail || `HTTP ${response.status}`,
      raw: data,
    };
  } catch (error) {
    return {
      success: false,
      fonnteId: null,
      message:
        error instanceof Error ? error.message : "Gagal menghubungi API Fonnte.",
      raw: null,
    };
  }
}
