
import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

interface KaseraPayResponse {
  id: string;
  status: string;
  checkout_url?: string;
  payment?: {
    qr_string?: string;
    channel?: string;
    va_number?: string;
  };
  amount: number;
  fee?: number;
  net?: number;
  expires_at?: string;
}

function getConfig() {
  const baseUrl = process.env.KASERA_PAY_BASE_URL;
  const apiKey = process.env.KASERA_PAY_KEY;

  if (!baseUrl || !apiKey) {
    throw new Error("Konfigurasi KaseraPay belum lengkap.");
  }

  return {
    baseUrl: baseUrl.replace(/\/+$/, ""),
    apiKey,
  };
}

async function kaseraRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const { baseUrl, apiKey } = getConfig();

  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    cache: "no-store",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      Accept: "application/json",
      "Content-Type": "application/json",
      ...options.headers,
    },
    signal: AbortSignal.timeout(20000),
  });

  const text = await response.text();

  let data: unknown;

  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    throw new Error("Respons KaseraPay bukan JSON yang valid.");
  }

  if (!response.ok) {
    const message =
      typeof data === "object" &&
      data !== null &&
      "message" in data &&
      typeof data.message === "string"
        ? data.message
        : "Permintaan KaseraPay gagal.";

    throw new Error(message);
  }

  return data as T;
}

export async function buatPembayaranKaseraPay(data: {
  kode: string;
  total: number;
  namaSantri: string;
  email?: string | null;
  nomorHp?: string | null;
  deskripsi: string;
}) {
  const appUrl = process.env.APP_URL;

  if (!appUrl) {
    throw new Error("APP_URL belum dikonfigurasi.");
  }

  const expires = Number(
    process.env.KASERA_PAY_EXPIRES_MINUTES || 30
  );

  const paymentMethods = (
    process.env.KASERA_PAY_PAYMENT_METHODS || "qris"
  )
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  if (!paymentMethods.length) {
    throw new Error("Metode pembayaran KaseraPay belum diatur.");
  }

  const payload = {
    amount: data.total,
    description: data.deskripsi,
    external_id: data.kode,
    customer: {
      name: data.namaSantri,
      ...(data.email ? { email: data.email } : {}),
      ...(data.nomorHp ? { phone: data.nomorHp } : {}),
    },
    return_url: `${appUrl.replace(/\/+$/, "")}/santri/pembayaran`,
    payment_methods: paymentMethods,
    expires_in_minutes: expires,
  };

  return kaseraRequest<KaseraPayResponse>(
    "/v1/transactions",
    {
      method: "POST",
      headers: {
        "Idempotency-Key": data.kode,
      },
      body: JSON.stringify(payload),
    }
  );
}

export async function ambilStatusKaseraPay(id: string) {
  return kaseraRequest<KaseraPayResponse>(
    `/v1/transactions/${encodeURIComponent(id)}`,
    {
      method: "GET",
    }
  );
}

export function verifikasiSignatureKaseraPay(
  rawBody: string,
  signature: string | null
): boolean {
  const secret = process.env.KASERA_PAY_WEBHOOK_SECRET;

  if (!secret || !signature) return false;

  const fields = signature.split(",");

  const timestampPart = fields.find(
    (part) => part.trim().startsWith("t=")
  );

  const signatures = fields
    .filter((part) => part.trim().startsWith("v1="))
    .map((part) => part.trim().slice(3))
    .filter((part) => /^[a-fA-F0-9]{64}$/.test(part));

  if (!timestampPart || !signatures.length) return false;

  const timestamp = Number(timestampPart.trim().slice(2));

  if (
    !Number.isSafeInteger(timestamp) ||
    Math.abs(Date.now() / 1000 - timestamp) > 300
  ) {
    return false;
  }

  const expected = createHmac("sha256", secret)
    .update(`${timestamp}.${rawBody}`)
    .digest();

  return signatures.some((signatureValue) => {
    const received = Buffer.from(signatureValue, "hex");

    return (
      received.length === expected.length &&
      timingSafeEqual(received, expected)
    );
  });
}
