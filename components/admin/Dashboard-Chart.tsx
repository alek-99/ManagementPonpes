
"use client";

import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  ArcElement,
  Filler,
  Tooltip,
  Legend,
} from "chart.js";

import { Line, Doughnut } from "react-chartjs-2";

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  ArcElement,
  Filler,
  Tooltip,
  Legend
);

type ChartProps = {
  labels: string[];
  pemasukan: number[];
  pengeluaran: number[];
  status: {
    lunas: number;
    sebagian: number;
    belumBayar: number;
  };
};

const rupiah = (value: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);

export default function DashboardCharts({
  labels,
  pemasukan,
  pengeluaran,
  status,
}: ChartProps) {
  const lineData = {
    labels,
    datasets: [
      {
        label: "Pemasukan",
        data: pemasukan,
        borderColor: "#198754",
        backgroundColor: "rgba(25,135,84,0.15)",
        fill: true,
        tension: 0.4,
        pointRadius: 3,
      },
      {
        label: "Pengeluaran",
        data: pengeluaran,
        borderColor: "#0d6efd",
        backgroundColor: "rgba(13,110,253,0.10)",
        fill: true,
        tension: 0.4,
        pointRadius: 3,
      },
    ],
  };

  const doughnutData = {
    labels: ["Lunas", "Sebagian", "Belum Bayar"],
    datasets: [
      {
        data: [
          status.lunas,
          status.sebagian,
          status.belumBayar,
        ],
        backgroundColor: [
          "#198754",
          "#ffc107",
          "#dc3545",
        ],
        borderWidth: 0,
      },
    ],
  };

  const lineOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: "bottom" as const,
      },
      tooltip: {
        callbacks: {
          label: (context: any) =>
            `${context.dataset.label}: ${rupiah(
              context.parsed.y
            )}`,
        },
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        ticks: {
          callback: (value: string | number) =>
            "Rp " + Number(value).toLocaleString("id-ID"),
        },
      },
    },
  };

  const doughnutOptions = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: "65%",
    plugins: {
      legend: {
        position: "bottom" as const,
      },
    },
  };

  return (
    <div className="row">
      <div className="col-lg-8">
        <div className="card card-primary card-outline">
          <div className="card-header">
            <h3 className="card-title">
              <i className="bi bi-graph-up me-2" />
              Grafik Pemasukan & Pengeluaran
            </h3>
            <div className="card-tools">
              <span className="badge text-bg-primary">
                6 Bulan Terakhir
              </span>
            </div>
          </div>

          <div className="card-body">
            <div style={{ height: "300px" }}>
              <Line
                data={lineData}
                options={lineOptions}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="col-lg-4">
        <div className="card card-success card-outline">
          <div className="card-header">
            <h3 className="card-title">
              <i className="bi bi-pie-chart me-2" />
              Status Pembayaran
            </h3>
          </div>

          <div className="card-body">
            <div style={{ height: "260px" }}>
              <Doughnut
                data={doughnutData}
                options={doughnutOptions}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
