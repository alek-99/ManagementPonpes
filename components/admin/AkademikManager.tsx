
"use client";

import React, { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Swal from "sweetalert2";

import {
  tambahTahunAjaran,
  updateTahunAjaran,
  aktifkanTahunAjaran,
  hapusTahunAjaran,

  tambahKelas,
  updateKelas,
  ubahStatusKelas,
  hapusKelas,

  tambahKamar,
  updateKamar,
  ubahStatusKamar,
  hapusKamar,

  tambahSantri,
  updateSantri,
  ubahStatusSantri,
  hapusSantri,

  tambahWaliSantri,
  updateWaliSantri,
  ubahNotifikasiWali,
  hapusWaliSantri,
} from "@/app/actions/akademik";

type Menu =
  | "tahun-ajaran"
  | "kelas"
  | "kamar"
  | "santri"
  | "wali-santri";

type RowData = Record<string, unknown> & {
  id: number;
};

type SantriOption = {
  id: number;
  nama_lengkap: string;
  nis?: string;
};

type FieldType =
  | "text"
  | "number"
  | "date"
  | "textarea"
  | "select"
  | "checkbox";

type FieldConfig = {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  placeholder?: string;
  options?: { value: string; label: string }[];
  col?: string;
};

type Props = {
  menu: Menu;
  title: string;
  subtitle: string;
  initialData: RowData[];
  santriOptions?: SantriOption[];
};

type FormValues = Record<string, string | number | boolean | null>;

const EMPTY_VALUE: FormValues = {};

const formatDate = (value: unknown) => {
  if (!value) return "-";

  const date = String(value).substring(0, 10);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return String(value);
  }

  const [year, month, day] = date.split("-");

  return `${day}-${month}-${year}`;
};

const formatValue = (value: unknown) => {
  if (value === null || value === undefined || value === "") {
    return "-";
  }

  if (typeof value === "boolean") {
    return value ? "Ya" : "Tidak";
  }

  return String(value);
};

const getInitialForm = (menu: Menu): FormValues => {
  switch (menu) {
    case "tahun-ajaran":
      return {
        nama: "",
        tanggal_mulai: "",
        tanggal_selesai: "",
        aktif: true,
      };

    case "kelas":
      return {
        nama: "",
        jenjang: "",
        wali_kelas: "",
        aktif: true,
      };

    case "kamar":
      return {
        nama_kamar: "",
        gedung: "",
        kapasitas: 1,
        musyrif: "",
        aktif: true,
      };

    case "santri":
      return {
        pengguna_id: null,
        nis: "",
        nama_lengkap: "",
        jenis_kelamin: "L",
        tempat_lahir: "",
        tanggal_lahir: "",
        alamat: "",
        no_hp: "",
        foto: "",
        kelas_id: null,
        kamar_id: null,
        tahun_masuk: new Date().getFullYear(),
        status: "aktif",
      };

    case "wali-santri":
      return {
        santri_id: "",
        nama: "",
        hubungan: "ayah",
        no_whatsapp: "",
        pekerjaan: "",
        alamat: "",
        terima_notifikasi: true,
      };

    default:
      return {};
  }
};

const fieldConfig: Record<Menu, FieldConfig[]> = {
  "tahun-ajaran": [
    {
      name: "nama",
      label: "Nama Tahun Ajaran",
      type: "text",
      required: true,
      placeholder: "Contoh: 2026/2027",
    },
    {
      name: "tanggal_mulai",
      label: "Tanggal Mulai",
      type: "date",
      required: true,
    },
    {
      name: "tanggal_selesai",
      label: "Tanggal Selesai",
      type: "date",
      required: true,
    },
    {
      name: "aktif",
      label: "Jadikan Tahun Ajaran Aktif",
      type: "checkbox",
    },
  ],

  kelas: [
    {
      name: "nama",
      label: "Nama Kelas",
      type: "text",
      required: true,
      placeholder: "Contoh: Kelas 1 A",
    },
    {
      name: "jenjang",
      label: "Jenjang",
      type: "select",
      options: [
        { value: "SD", label: "SD" },
        { value: "SMP", label: "SMP" },
        { value: "SMA", label: "SMA" },
        { value: "LAINNYA", label: "Lainnya" },
      ],
    },
    {
      name: "wali_kelas",
      label: "Wali Kelas",
      type: "text",
      placeholder: "Nama wali kelas",
    },
    {
      name: "aktif",
      label: "Status Aktif",
      type: "checkbox",
    },
  ],

  kamar: [
    {
      name: "nama_kamar",
      label: "Nama Kamar",
      type: "text",
      required: true,
      placeholder: "Contoh: Kamar A1",
    },
    {
      name: "gedung",
      label: "Gedung",
      type: "text",
      placeholder: "Nama gedung",
    },
    {
      name: "kapasitas",
      label: "Kapasitas",
      type: "number",
      required: true,
    },
    {
      name: "musyrif",
      label: "Nama Musyrif",
      type: "text",
      placeholder: "Nama musyrif",
    },
    {
      name: "aktif",
      label: "Status Aktif",
      type: "checkbox",
    },
  ],

  santri: [
    {
      name: "nis",
      label: "Nomor Induk Santri",
      type: "text",
      required: true,
      placeholder: "Masukkan NIS",
    },
    {
      name: "nama_lengkap",
      label: "Nama Lengkap",
      type: "text",
      required: true,
      placeholder: "Nama lengkap santri",
    },
    {
      name: "jenis_kelamin",
      label: "Jenis Kelamin",
      type: "select",
      required: true,
      options: [
        { value: "L", label: "Laki-laki" },
        { value: "P", label: "Perempuan" },
      ],
    },
    {
      name: "tempat_lahir",
      label: "Tempat Lahir",
      type: "text",
    },
    {
      name: "tanggal_lahir",
      label: "Tanggal Lahir",
      type: "date",
    },
    {
      name: "no_hp",
      label: "Nomor HP",
      type: "text",
      placeholder: "08xxxxxxxxxx",
    },
    {
      name: "kelas_id",
      label: "Kelas",
      type: "select",
    },
    {
      name: "kamar_id",
      label: "Kamar ID",
      type: "number",
      placeholder: "Masukkan ID kamar",
    },
    {
      name: "tahun_masuk",
      label: "Tahun Masuk",
      type: "number",
    },
    {
      name: "status",
      label: "Status Santri",
      type: "select",
      options: [
        { value: "aktif", label: "Aktif" },
        { value: "cuti", label: "Cuti" },
        { value: "lulus", label: "Lulus" },
        { value: "keluar", label: "Keluar" },
      ],
    },
    {
      name: "alamat",
      label: "Alamat",
      type: "textarea",
    },
  ],

  "wali-santri": [
    {
      name: "santri_id",
      label: "Santri",
      type: "select",
      required: true,
    },
    {
      name: "nama",
      label: "Nama Wali",
      type: "text",
      required: true,
      placeholder: "Nama lengkap wali",
    },
    {
      name: "hubungan",
      label: "Hubungan",
      type: "select",
      required: true,
      options: [
        { value: "ayah", label: "Ayah" },
        { value: "ibu", label: "Ibu" },
        { value: "wali", label: "Wali" },
      ],
    },
    {
      name: "no_whatsapp",
      label: "Nomor WhatsApp",
      type: "text",
      required: true,
      placeholder: "08xxxxxxxxxx",
    },
    {
      name: "pekerjaan",
      label: "Pekerjaan",
      type: "text",
    },
    {
      name: "alamat",
      label: "Alamat",
      type: "textarea",
    },
    {
      name: "terima_notifikasi",
      label: "Terima Notifikasi",
      type: "checkbox",
    },
  ],
};

export default function AkademikManager({
  menu,
  title,
  subtitle,
  initialData,
  santriOptions = [],
}: Props) {
  const router = useRouter();

  const [data, setData] = useState<RowData[]>(initialData);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [modal, setModal] = useState<
    "form" | "detail" | null
  >(null);

  const [selected, setSelected] = useState<RowData | null>(null);
  const [form, setForm] = useState<FormValues>(
    getInitialForm(menu)
  );

  const [isPending, startTransition] = useTransition();

  const [perPage, setPerPage] = useState(10);

  const fields = fieldConfig[menu];

  useEffect(() => {
    setData(initialData);
  }, [initialData]);

  useEffect(() => {
    setPage(1);
  }, [search, perPage]);

  const filteredData = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    if (!keyword) return data;

    return data.filter((item) =>
      Object.values(item).some((value) =>
        String(value ?? "")
          .toLowerCase()
          .includes(keyword)
      )
    );
  }, [data, search]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredData.length / perPage)
  );

  const currentPage = Math.min(page, totalPages);

  const paginatedData = filteredData.slice(
    (currentPage - 1) * perPage,
    currentPage * perPage
  );

  const closeModal = () => {
    setModal(null);
    setSelected(null);
    setForm(getInitialForm(menu));
  };

  const openAdd = () => {
    setSelected(null);
    setForm(getInitialForm(menu));
    setModal("form");
  };

  const openEdit = (item: RowData) => {
    const values: FormValues = {};

    fields.forEach((field) => {
      const value = item[field.name];

      if (field.type === "date") {
        values[field.name] =
          value ? String(value).substring(0, 10) : "";
      } else {
        values[field.name] =
          value === null || value === undefined
            ? field.type === "checkbox"
              ? false
              : ""
            : (value as string | number | boolean);
      }
    });

    setSelected(item);
    setForm({
      ...getInitialForm(menu),
      ...values,
    });
    setModal("form");
  };

  const openDetail = (item: RowData) => {
    setSelected(item);
    setModal("detail");
  };

  const updateField = (
    name: string,
    value: string | number | boolean
  ) => {
    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const getInputValue = (name: string) => {
    const value = form[name];

    if (value === null || value === undefined) return "";

    return String(value);
  };

  const renderField = (field: FieldConfig) => {
    const value = form[field.name];

    if (field.type === "checkbox") {
      return (
        <div className="form-check form-switch">
          <input
            className="form-check-input"
            type="checkbox"
            id={`field-${field.name}`}
            checked={Boolean(value)}
            onChange={(event) =>
              updateField(field.name, event.target.checked)
            }
          />
          <label
            className="form-check-label"
            htmlFor={`field-${field.name}`}
          >
            {field.label}
          </label>
        </div>
      );
    }

    if (field.type === "textarea") {
      return (
        <textarea
          className="form-control"
          rows={3}
          id={`field-${field.name}`}
          placeholder={field.placeholder}
          value={getInputValue(field.name)}
          required={field.required}
          onChange={(event) =>
            updateField(field.name, event.target.value)
          }
        />
      );
    }

    if (field.type === "select") {
      let options = field.options ?? [];

      if (menu === "santri" && field.name === "kelas_id") {
        options = [
          { value: "", label: "Pilih kelas" },
          ...data
            .filter((item) => item.id && item.nama)
            .map((item) => ({
              value: String(item.id),
              label: String(item.nama),
            })),
        ];
      }

      if (menu === "wali-santri" && field.name === "santri_id") {
        options = [
          { value: "", label: "Pilih santri" },
          ...santriOptions.map((santri) => ({
            value: String(santri.id),
            label: `${santri.nama_lengkap}${
              santri.nis ? ` (${santri.nis})` : ""
            }`,
          })),
        ];
      }

      return (
        <select
          className="form-select"
          id={`field-${field.name}`}
          value={getInputValue(field.name)}
          required={field.required}
          onChange={(event) =>
            updateField(field.name, event.target.value)
          }
        >
          {!options.some((option) => option.value === "") && (
            <option value="">Pilih {field.label}</option>
          )}

          {options.map((option) => (
            <option
              key={option.value}
              value={option.value}
            >
              {option.label}
            </option>
          ))}
        </select>
      );
    }

    return (
      <input
        className="form-control"
        type={field.type}
        id={`field-${field.name}`}
        placeholder={field.placeholder}
        value={getInputValue(field.name)}
        required={field.required}
        min={field.type === "number" ? 0 : undefined}
        onChange={(event) =>
          updateField(
            field.name,
            field.type === "number"
              ? event.target.value === ""
                ? ""
                : Number(event.target.value)
              : event.target.value
          )
        }
      />
    );
  };

  const getPayload = (): Record<string, unknown> => {
    const payload: Record<string, unknown> = {};

    fields.forEach((field) => {
      let value = form[field.name];

      if (field.type === "checkbox") {
        payload[field.name] = Boolean(value);
        return;
      }

      if (
        field.name === "kelas_id" ||
        field.name === "kamar_id" ||
        field.name === "pengguna_id" ||
        field.name === "tahun_masuk" ||
        field.name === "santri_id" ||
        field.name === "kapasitas"
      ) {
        if (value === "" || value === null || value === undefined) {
          payload[field.name] =
            field.name === "santri_id" || field.name === "kapasitas"
              ? 0
              : null;
        } else {
          payload[field.name] = Number(value);
        }

        return;
      }

      payload[field.name] = value ?? "";
    });

    return payload;
  };

  const saveData = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (isPending) return;

    const payload = getPayload();

    startTransition(async () => {
      try {
        let result;

        if (menu === "tahun-ajaran") {
          result = selected
            ? await updateTahunAjaran(
                selected.id,
                payload as Parameters<typeof updateTahunAjaran>[1]
              )
            : await tambahTahunAjaran(
                payload as Parameters<typeof tambahTahunAjaran>[0]
              );
        }

        if (menu === "kelas") {
          result = selected
            ? await updateKelas(
                selected.id,
                payload as Parameters<typeof updateKelas>[1]
              )
            : await tambahKelas(
                payload as Parameters<typeof tambahKelas>[0]
              );
        }

        if (menu === "kamar") {
          result = selected
            ? await updateKamar(
                selected.id,
                payload as Parameters<typeof updateKamar>[1]
              )
            : await tambahKamar(
                payload as Parameters<typeof tambahKamar>[0]
              );
        }

        if (menu === "santri") {
          result = selected
            ? await updateSantri(
                selected.id,
                payload as Parameters<typeof updateSantri>[1]
              )
            : await tambahSantri(
                payload as Parameters<typeof tambahSantri>[0]
              );
        }

        if (menu === "wali-santri") {
          result = selected
            ? await updateWaliSantri(
                selected.id,
                payload as Parameters<typeof updateWaliSantri>[1]
              )
            : await tambahWaliSantri(
                payload as Parameters<typeof tambahWaliSantri>[0]
              );
        }

        if (!result) {
          throw new Error("Aksi tidak ditemukan.");
        }

        if (!result.success) {
          await Swal.fire({
            icon: "error",
            title: "Gagal",
            text: result.message || "Data gagal disimpan.",
            confirmButtonColor: "#dc3545",
          });

          return;
        }

        closeModal();

        await Swal.fire({
          icon: "success",
          title: "Berhasil",
          text: result.message || "Data berhasil disimpan.",
          timer: 1500,
          showConfirmButton: false,
        });

        router.refresh();
      } catch (error) {
        console.error(error);

        Swal.fire({
          icon: "error",
          title: "Terjadi Kesalahan",
          text:
            error instanceof Error
              ? error.message
              : "Tidak dapat menyimpan data.",
          confirmButtonColor: "#dc3545",
        });
      }
    });
  };

  const deleteData = async (item: RowData) => {
    const confirmation = await Swal.fire({
      title: "Hapus Data?",
      text: "Data yang dihapus tidak dapat dikembalikan.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Ya, Hapus",
      cancelButtonText: "Batal",
      confirmButtonColor: "#dc3545",
      cancelButtonColor: "#6c757d",
      reverseButtons: true,
    });

    if (!confirmation.isConfirmed || isPending) return;

    startTransition(async () => {
      try {
        let result;

        if (menu === "tahun-ajaran") {
          result = await hapusTahunAjaran(item.id);
        } else if (menu === "kelas") {
          result = await hapusKelas(item.id);
        } else if (menu === "kamar") {
          result = await hapusKamar(item.id);
        } else if (menu === "santri") {
          result = await hapusSantri(item.id);
        } else {
          result = await hapusWaliSantri(item.id);
        }

        if (!result.success) {
          await Swal.fire({
            icon: "error",
            title: "Gagal Menghapus",
            text: result.message,
            confirmButtonColor: "#dc3545",
          });

          return;
        }

        await Swal.fire({
          icon: "success",
          title: "Berhasil",
          text: result.message || "Data berhasil dihapus.",
          timer: 1500,
          showConfirmButton: false,
        });

        router.refresh();
      } catch (error) {
        console.error(error);

        Swal.fire({
          icon: "error",
          title: "Terjadi Kesalahan",
          text: "Data gagal dihapus.",
          confirmButtonColor: "#dc3545",
        });
      }
    });
  };

  const changeStatus = async (item: RowData) => {
    if (isPending) return;

    try {
      let result;

      if (menu === "tahun-ajaran") {
        const confirmation = await Swal.fire({
          title: "Aktifkan Tahun Ajaran?",
          text: "Tahun ajaran ini akan menjadi tahun ajaran aktif.",
          icon: "question",
          showCancelButton: true,
          confirmButtonText: "Aktifkan",
          cancelButtonText: "Batal",
          confirmButtonColor: "#198754",
        });

        if (!confirmation.isConfirmed) return;

        result = await aktifkanTahunAjaran(item.id);
      }

      if (menu === "kelas") {
        result = await ubahStatusKelas(
          item.id,
          !Boolean(item.aktif)
        );
      }

      if (menu === "kamar") {
        result = await ubahStatusKamar(
          item.id,
          !Boolean(item.aktif)
        );
      }

      if (menu === "santri") {
        const currentStatus = String(item.status ?? "aktif");

        const nextStatus =
          currentStatus === "aktif" ? "cuti" : "aktif";

        result = await ubahStatusSantri(
          item.id,
          nextStatus as "aktif" | "cuti" | "lulus" | "keluar"
        );
      }

      if (menu === "wali-santri") {
        result = await ubahNotifikasiWali(
          item.id,
          !Boolean(item.terima_notifikasi)
        );
      }

      if (!result) return;

      if (!result.success) {
        await Swal.fire({
          icon: "error",
          title: "Gagal",
          text: result.message,
          confirmButtonColor: "#dc3545",
        });

        return;
      }

      await Swal.fire({
        icon: "success",
        title: "Berhasil",
        text: result.message || "Status berhasil diperbarui.",
        timer: 1300,
        showConfirmButton: false,
      });

      router.refresh();
    } catch (error) {
      console.error(error);

      Swal.fire({
        icon: "error",
        title: "Terjadi Kesalahan",
        text: "Status gagal diperbarui.",
        confirmButtonColor: "#dc3545",
      });
    }
  };

  const getMainName = (item: RowData) => {
    if (menu === "tahun-ajaran") return item.nama;
    if (menu === "kelas") return item.nama;
    if (menu === "kamar") return item.nama_kamar;
    if (menu === "santri") return item.nama_lengkap;
    return item.nama;
  };

  const getStatus = (item: RowData) => {
    if (menu === "santri") {
      return String(item.status ?? "-");
    }

    if (menu === "wali-santri") {
      return item.terima_notifikasi ? "Aktif" : "Nonaktif";
    }

    return item.aktif ? "Aktif" : "Nonaktif";
  };

  const getStatusBadge = (item: RowData) => {
    const status = getStatus(item).toLowerCase();

    if (status === "aktif") {
      return (
        <span className="badge bg-success text-white px-3 py-2">
          Aktif
        </span>
      );
    }

    if (status === "cuti") {
      return (
        <span className="badge bg-warning text-dark px-3 py-2">
          Cuti
        </span>
      );
    }

    if (status === "lulus") {
      return (
        <span className="badge bg-primary text-white px-3 py-2">
          Lulus
        </span>
      );
    }

    if (status === "keluar") {
      return (
        <span className="badge bg-danger text-white px-3 py-2">
          Keluar
        </span>
      );
    }

    return (
      <span className="badge bg-secondary text-white px-3 py-2">
        Nonaktif
      </span>
    );
  };

  const getColumns = () => {
    switch (menu) {
      case "tahun-ajaran":
        return [
          { key: "nama", label: "Tahun Ajaran" },
          { key: "tanggal_mulai", label: "Tanggal Mulai" },
          { key: "tanggal_selesai", label: "Tanggal Selesai" },
          { key: "status", label: "Status" },
        ];

      case "kelas":
        return [
          { key: "nama", label: "Nama Kelas" },
          { key: "jenjang", label: "Jenjang" },
          { key: "wali_kelas", label: "Wali Kelas" },
          { key: "status", label: "Status" },
        ];

      case "kamar":
        return [
          { key: "nama_kamar", label: "Nama Kamar" },
          { key: "gedung", label: "Gedung" },
          { key: "kapasitas", label: "Kapasitas" },
          { key: "musyrif", label: "Musyrif" },
          { key: "status", label: "Status" },
        ];

      case "santri":
        return [
          { key: "nis", label: "NIS" },
          { key: "nama_lengkap", label: "Nama Santri" },
          { key: "jenis_kelamin", label: "Jenis Kelamin" },
          { key: "nama_kelas", label: "Kelas" },
          { key: "nama_kamar", label: "Kamar" },
          { key: "status", label: "Status" },
        ];

      case "wali-santri":
        return [
          { key: "nama", label: "Nama Wali" },
          { key: "nama_santri", label: "Nama Santri" },
          { key: "hubungan", label: "Hubungan" },
          { key: "no_whatsapp", label: "WhatsApp" },
          { key: "status", label: "Notifikasi" },
        ];
    }
  };

  const columns = getColumns();

  const renderCell = (item: RowData, key: string) => {
    if (key === "status") {
      return getStatusBadge(item);
    }

    if (key === "tanggal_mulai" || key === "tanggal_selesai") {
      return formatDate(item[key]);
    }

    if (key === "jenis_kelamin") {
      return item[key] === "L" ? "Laki-laki" : "Perempuan";
    }

    return formatValue(item[key]);
  };

  const getStatusActionLabel = () => {
    if (menu === "tahun-ajaran") return "Aktifkan";
    if (menu === "kelas" || menu === "kamar") return "Ubah Status";
    if (menu === "santri") return "Ubah Status";
    return "Notifikasi";
  };

  return (
    <div className="container-fluid px-0">

      {/* Header */}
      <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 mb-4">
        <div>
          <h3 className="fw-bold text-dark mb-1">
            {title}
          </h3>

          <p className="text-secondary mb-0">
            {subtitle}
          </p>
        </div>

        <button
          type="button"
          className="btn btn-primary px-4 py-2"
          onClick={openAdd}
          disabled={isPending}
        >
          <i className="bi bi-plus-lg me-2" />
          Tambah Data
        </button>
      </div>

      {/* Summary */}
      <div className="row g-3 mb-4">
        <div className="col-12 col-sm-6 col-xl-4">
          <div className="card border shadow-sm h-100">
            <div className="card-body d-flex align-items-center gap-3">
              <div
                className="bg-primary text-white rounded p-3"
              >
                <i className="bi bi-database fs-4" />
              </div>

              <div>
                <div className="text-secondary small">
                  Total Data
                </div>
                <h4 className="fw-bold text-dark mb-0">
                  {data.length}
                </h4>
              </div>
            </div>
          </div>
        </div>

        <div className="col-12 col-sm-6 col-xl-4">
          <div className="card border shadow-sm h-100">
            <div className="card-body d-flex align-items-center gap-3">
              <div
                className="bg-success text-white rounded p-3"
              >
                <i className="bi bi-check-circle fs-4" />
              </div>

              <div>
                <div className="text-secondary small">
                  Data Aktif
                </div>
                <h4 className="fw-bold text-dark mb-0">
                  {data.filter((item) => {
                    if (menu === "santri") {
                      return item.status === "aktif";
                    }

                    if (menu === "wali-santri") {
                      return Boolean(item.terima_notifikasi);
                    }

                    return Boolean(item.aktif);
                  }).length}
                </h4>
              </div>
            </div>
          </div>
        </div>

        <div className="col-12 col-sm-6 col-xl-4">
          <div className="card border shadow-sm h-100">
            <div className="card-body d-flex align-items-center gap-3">
              <div
                className="bg-secondary text-white rounded p-3"
              >
                <i className="bi bi-funnel fs-4" />
              </div>

              <div>
                <div className="text-secondary small">
                  Hasil Pencarian
                </div>
                <h4 className="fw-bold text-dark mb-0">
                  {filteredData.length}
                </h4>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="card border shadow-sm">
        <div className="card-header bg-white py-3">
          <div className="row align-items-center g-3">
            <div className="col-12 col-lg-5">
              <h5 className="fw-bold text-dark mb-1">
                Daftar {title}
              </h5>
              <small className="text-secondary">
                Kelola data melalui tabel berikut.
              </small>
            </div>

            <div className="col-12 col-lg-7">
              <div className="d-flex flex-column flex-sm-row justify-content-lg-end gap-2">
                <div className="input-group">
                  <span className="input-group-text bg-white">
                    <i className="bi bi-search" />
                  </span>

                  <input
                    type="search"
                    className="form-control"
                    placeholder="Cari data..."
                    value={search}
                    onChange={(event) =>
                      setSearch(event.target.value)
                    }
                  />
                </div>

                <select
                  className="form-select"
                  style={{ maxWidth: "110px" }}
                  value={perPage}
                  onChange={(event) =>
                    setPerPage(Number(event.target.value))
                  }
                >
                  <option value={10}>10 data</option>
                  <option value={25}>25 data</option>
                  <option value={50}>50 data</option>
                  <option value={100}>100 data</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        <div className="card-body p-0">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th className="ps-4" style={{ width: "60px" }}>
                    No.
                  </th>

                  {columns.map((column) => (
                    <th key={column.key}>
                      {column.label}
                    </th>
                  ))}

                  <th
                    className="text-end pe-4"
                    style={{ minWidth: "170px" }}
                  >
                    Aksi
                  </th>
                </tr>
              </thead>

              <tbody>
                {paginatedData.length > 0 ? (
                  paginatedData.map((item, index) => (
                    <tr key={item.id}>
                      <td className="ps-4 text-secondary">
                        {(currentPage - 1) * perPage +
                          index +
                          1}
                      </td>

                      {columns.map((column) => (
                        <td key={column.key}>
                          {renderCell(item, column.key)}
                        </td>
                      ))}

                      <td className="text-end pe-4">
                        <div className="d-inline-flex gap-1">
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-secondary"
                            title="Detail"
                            onClick={() => openDetail(item)}
                          >
                            <i className="bi bi-eye" />
                          </button>

                          <button
                            type="button"
                            className="btn btn-sm btn-outline-primary"
                            title="Edit"
                            onClick={() => openEdit(item)}
                          >
                            <i className="bi bi-pencil" />
                          </button>

                          <button
                            type="button"
                            className="btn btn-sm btn-outline-danger"
                            title="Hapus"
                            onClick={() => deleteData(item)}
                            disabled={isPending}
                          >
                            <i className="bi bi-trash" />
                          </button>

                          <button
                            type="button"
                            className="btn btn-sm btn-outline-success"
                            title={getStatusActionLabel()}
                            onClick={() => changeStatus(item)}
                            disabled={isPending}
                          >
                            <i className="bi bi-arrow-repeat" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td
                      colSpan={columns.length + 2}
                      className="text-center py-5"
                    >
                      <div className="text-secondary mb-2">
                        <i className="bi bi-inbox fs-1" />
                      </div>

                      <h6 className="fw-semibold text-dark">
                        Data tidak ditemukan
                      </h6>

                      <p className="text-secondary small mb-0">
                        Belum ada data yang sesuai dengan pencarian.
                      </p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Pagination */}
        <div className="card-footer bg-white py-3">
          <div className="d-flex flex-column flex-md-row justify-content-between align-items-center gap-3">
            <small className="text-secondary">
              Menampilkan{" "}
              {filteredData.length === 0
                ? 0
                : (currentPage - 1) * perPage + 1}
              {" - "}
              {Math.min(currentPage * perPage, filteredData.length)}
              {" dari "}
              {filteredData.length} data
            </small>

            <nav aria-label="Pagination">
              <ul className="pagination pagination-sm mb-0">
                <li
                  className={`page-item ${
                    currentPage === 1 ? "disabled" : ""
                  }`}
                >
                  <button
                    type="button"
                    className="page-link"
                    onClick={() =>
                      setPage((previous) =>
                        Math.max(1, previous - 1)
                      )
                    }
                    disabled={currentPage === 1}
                  >
                    <i className="bi bi-chevron-left" />
                  </button>
                </li>

                {Array.from(
                  { length: totalPages },
                  (_, index) => index + 1
                )
                  .filter(
                    (number) =>
                      number === 1 ||
                      number === totalPages ||
                      Math.abs(number - currentPage) <= 1
                  )
                  .map((number, index, array) => (
                    <React.Fragment key={number}>
                      {index > 0 &&
                        number - array[index - 1] > 1 && (
                          <li className="page-item disabled">
                            <span className="page-link">
                              ...
                            </span>
                          </li>
                        )}

                      <li
                        className={`page-item ${
                          currentPage === number ? "active" : ""
                        }`}
                      >
                        <button
                          type="button"
                          className="page-link"
                          onClick={() => setPage(number)}
                        >
                          {number}
                        </button>
                      </li>
                    </React.Fragment>
                  ))}
                
                <li
                  className={`page-item ${
                    currentPage === totalPages ? "disabled" : ""
                  }`}
                >
                  <button
                    type="button"
                    className="page-link"
                    onClick={() =>
                      setPage((previous) =>
                        Math.min(totalPages, previous + 1)
                      )
                    }
                    disabled={currentPage === totalPages}
                  >
                    <i className="bi bi-chevron-right" />
                  </button>
                </li>
              </ul>
            </nav>
          </div>
        </div>
      </div>

      {/* Modal Form */}
      {modal === "form" && (
        <>
          <div
            className="modal-backdrop fade show"
            onClick={closeModal}
          />

          <div
            className="modal fade show d-block"
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
          >
            <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
              <div className="modal-content border-0 shadow">
                <form onSubmit={saveData}>
                  <div className="modal-header">
                    <div>
                      <h5 className="modal-title fw-bold text-dark">
                        {selected ? "Edit Data" : "Tambah Data"}
                      </h5>

                      <small className="text-secondary">
                        {title}
                      </small>
                    </div>

                    <button
                      type="button"
                      className="btn-close"
                      onClick={closeModal}
                      aria-label="Tutup"
                      disabled={isPending}
                    />
                  </div>

                  <div className="modal-body p-4">
                    <div className="row g-3">
                      {fields.map((field) => (
                        <div
                          key={field.name}
                          className={
                            field.type === "textarea"
                              ? "col-12"
                              : field.type === "checkbox"
                                ? "col-12"
                                : "col-12 col-md-6"
                          }
                        >
                          {field.type !== "checkbox" && (
                            <label
                              htmlFor={`field-${field.name}`}
                              className="form-label fw-semibold text-dark"
                            >
                              {field.label}

                              {field.required && (
                                <span className="text-danger ms-1">
                                  *
                                </span>
                              )}
                            </label>
                          )}

                          {renderField(field)}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="modal-footer">
                    <button
                      type="button"
                      className="btn btn-light border"
                      onClick={closeModal}
                      disabled={isPending}
                    >
                      Batal
                    </button>

                    <button
                      type="submit"
                      className="btn btn-primary px-4"
                      disabled={isPending}
                    >
                      {isPending ? (
                        <>
                          <span className="spinner-border spinner-border-sm me-2" />
                          Menyimpan...
                        </>
                      ) : (
                        <>
                          <i className="bi bi-check-lg me-2" />
                          Simpan Data
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Modal Detail */}
      {modal === "detail" && selected && (
        <>
          <div
            className="modal-backdrop fade show"
            onClick={closeModal}
          />

          <div
            className="modal fade show d-block"
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
          >
            <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
              <div className="modal-content border-0 shadow">
                <div className="modal-header">
                  <div>
                    <h5 className="modal-title fw-bold text-dark">
                      Detail Data
                    </h5>

                    <small className="text-secondary">
                      Informasi lengkap {title.toLowerCase()}
                    </small>
                  </div>

                  <button
                    type="button"
                    className="btn-close"
                    onClick={closeModal}
                    aria-label="Tutup"
                  />
                </div>

                <div className="modal-body p-4">
                  <div className="d-flex align-items-center gap-3 mb-4">
                    <div className="bg-primary text-white rounded p-3">
                      <i className="bi bi-person-vcard fs-3" />
                    </div>

                    <div>
                      <h5 className="fw-bold text-dark mb-1">
                        {String(getMainName(selected) ?? "-")}
                      </h5>

                      <div className="text-secondary small">
                        ID Data: #{selected.id}
                      </div>
                    </div>
                  </div>

                  <div className="table-responsive">
                    <table className="table table-bordered align-middle mb-0">
                      <tbody>
                        {fields.map((field) => {
                          let value = selected[field.name];

                          if (field.type === "date") {
                            value = formatDate(value);
                          } else if (field.type === "checkbox") {
                            value = value ? "Ya" : "Tidak";
                          } else if (
                            field.name === "jenis_kelamin"
                          ) {
                            value =
                              value === "L"
                                ? "Laki-laki"
                                : "Perempuan";
                          }

                          return (
                            <tr key={field.name}>
                              <th
                                className="bg-light text-dark"
                                style={{ width: "35%" }}
                              >
                                {field.label}
                              </th>

                              <td className="text-dark">
                                {formatValue(value)}
                              </td>
                            </tr>
                          );
                        })}

                        {menu === "santri" && (
                          <>
                            <tr>
                              <th className="bg-light text-dark">
                                Kelas
                              </th>
                              <td>
                                {formatValue(selected.nama_kelas)}
                              </td>
                            </tr>

                            <tr>
                              <th className="bg-light text-dark">
                                Kamar
                              </th>
                              <td>
                                {formatValue(selected.nama_kamar)}
                              </td>
                            </tr>
                          </>
                        )}

                        {menu === "wali-santri" && (
                          <tr>
                            <th className="bg-light text-dark">
                              Nama Santri
                            </th>
                            <td>
                              {formatValue(selected.nama_santri)}
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="modal-footer">
                  <button
                    type="button"
                    className="btn btn-light border"
                    onClick={closeModal}
                  >
                    Tutup
                  </button>

                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => openEdit(selected)}
                  >
                    <i className="bi bi-pencil me-2" />
                    Edit Data
                  </button>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

    </div>
  );
}
