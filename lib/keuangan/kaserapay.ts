import "server-only";

export type KaseraPayInput = {
    amount: number;
    description?: string;
    external_id?: string;
    merchant_ref?: string;

    customer?: {
        name?: string;
        email?: string;
        phone?: string;
    };

    order_items?: {
        name: string;
        price: number;
        quantity: number;
    }[];

    return_url?: string;
    payment_methods?: string[];
    expires_in_minutes?: number;

    // Dibutuhkan untuk transaksi di atas Rp1.000.000
    delivery_date?: string;
    delivery_terms_shown?: boolean;
};

export type KaseraPayTransaction = {
    id: string;
    status:
        | "pending"
        | "succeeded"
        | "expired"
        | "canceled"
        | "failed";

    amount: number;
    fee: number;
    net: number;
    checkout_url: string;
    expires_at: string;
};

const BASE_URL = (
    process.env.KASERA_PAY_BASE_URL || "https://pay.kasera.id"
).replace(/\/+$/, "");

function getApiKey(): string {
    const key = process.env.KASERA_PAY_KEY;

    if (!key) {
        throw new Error("KASERA_PAY_KEY belum dikonfigurasi.");
    }

    return key;
}

async function parseResponse(
    response: Response,
): Promise<Record<string, unknown>> {
    const text = await response.text();

    try {
        return JSON.parse(text) as Record<string, unknown>;
    } catch {
        throw new Error(
            `Respons Kasera Pay bukan JSON. HTTP ${response.status}`,
        );
    }
}

export async function createKaseraTransaction(
    input: KaseraPayInput,
    idempotencyKey: string,
): Promise<KaseraPayTransaction> {
    if (!Number.isSafeInteger(input.amount) || input.amount <= 0) {
        throw new Error("Nominal pembayaran tidak valid.");
    }

    if (!idempotencyKey.trim()) {
        throw new Error("Idempotency key wajib diisi.");
    }

    const response = await fetch(`${BASE_URL}/v1/transactions`, {
        method: "POST",
        headers: {
            Authorization: `Bearer ${getApiKey()}`,
            "Content-Type": "application/json",
            "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify(input),
        cache: "no-store",
        signal: AbortSignal.timeout(20000),
    });

    const body = await parseResponse(response);

    if (!response.ok) {
        const error = body.error as
            | { code?: string; message?: string }
            | undefined;

        throw new Error(
            `Kasera Pay ${response.status}: ${
                error?.code || error?.message || "request_failed"
            }`,
        );
    }

    // Dokumentasi API mengembalikan objek transaksi pada body.
    // Validasi dilakukan agar respons yang tidak lengkap tidak disimpan.
    if (
        typeof body.id !== "string" ||
        typeof body.checkout_url !== "string" ||
        typeof body.status !== "string"
    ) {
        throw new Error("Format respons transaksi Kasera Pay tidak valid.");
    }

    return body as unknown as KaseraPayTransaction;
}

export async function getKaseraTransaction(
    id: string,
): Promise<KaseraPayTransaction> {
    if (!id.trim()) {
        throw new Error("ID transaksi Kasera Pay kosong.");
    }

    const response = await fetch(
        `${BASE_URL}/v1/transactions/${encodeURIComponent(id)}`,
        {
            method: "GET",
            headers: {
                Authorization: `Bearer ${getApiKey()}`,
            },
            cache: "no-store",
            signal: AbortSignal.timeout(15000),
        },
    );

    const body = await parseResponse(response);

    if (!response.ok) {
        throw new Error(`Gagal membaca transaksi Kasera Pay: HTTP ${response.status}`);
    }

    return body as unknown as KaseraPayTransaction;
}