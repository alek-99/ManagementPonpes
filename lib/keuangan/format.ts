
export function rupiah(value: number | string | null | undefined): string {
  const amount = Number(value ?? 0);

  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export function tanggal(value: string | Date | null): string {
  if (!value) return "-";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "-";

  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function bulan(value: number | null): string {
  if (!value) return "-";

  return new Intl.DateTimeFormat("id-ID", {
    month: "long",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(2020, value - 1, 1)));
}

export function statusTagihan(status: string) {
  const styles: Record<string, string> = {
    belum_bayar: "bg-danger",
    sebagian: "bg-warning text-dark",
    lunas: "bg-success",
    dibatalkan: "bg-secondary",
  };

  const labels: Record<string, string> = {
    belum_bayar: "Belum Bayar",
    sebagian: "Sebagian",
    lunas: "Lunas",
    dibatalkan: "Dibatalkan",
  };

  return {
    className: styles[status] ?? "bg-secondary",
    label: labels[status] ?? status,
  };
}
