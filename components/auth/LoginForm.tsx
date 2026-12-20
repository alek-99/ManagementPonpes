"use client";

import { useActionState } from "react";
import {
  loginAction,
  type LoginState,
} from "@/app/actions/auth";

const initialState: LoginState = {};

export default function LoginForm() {
  const [state, formAction, pending] = useActionState(
    loginAction,
    initialState
  );

  return (
    <div className="container-fluid min-vh-100">
      <div className="row min-vh-100">

        {/* Bagian kiri */}
        <div className="col-lg-6 d-none d-lg-flex
          align-items-center justify-content-center
          bg-success text-white p-5">

          <div className="text-center">

            <div className="mb-4">
              <i className="bi bi-mortarboard-fill"
                style={{ fontSize: "75px" }} />
            </div>

            <h1 className="fw-bold">
              Sistem Manajemen Pondok Pesantren
            </h1>

            <p className="mt-3 opacity-75">
              Sistem informasi administrasi, akademik,
              dan pembayaran bulanan santri.
            </p>

          </div>
        </div>

        {/* Bagian kanan */}
        <div className="col-lg-6 d-flex
          align-items-center justify-content-center
          bg-light p-4">

          <div className="card border-0 shadow-sm
            w-100" style={{ maxWidth: "420px" }}>

            <div className="card-body p-4 p-md-5">

              <div className="text-center mb-4">

                <div className="text-success mb-3">
                  <i className="bi bi-shield-lock-fill"
                    style={{ fontSize: "45px" }} />
                </div>

                <h3 className="fw-bold">
                  Selamat Datang
                </h3>

                <p className="text-muted">
                  Silakan login ke akun Anda
                </p>

              </div>

              <form action={formAction}>

                <div className="mb-3">

                  <label className="form-label fw-semibold">
                    Username / NIS / Email
                  </label>

                  <input
                    type="text"
                    name="identitas"
                    className="form-control form-control-lg"
                    placeholder="Masukkan username atau NIS"
                    autoComplete="username"
                    required
                  />

                </div>

                <div className="mb-4">

                  <label className="form-label fw-semibold">
                    Password
                  </label>

                  <input
                    type="password"
                    name="password"
                    className="form-control form-control-lg"
                    placeholder="Masukkan password"
                    autoComplete="current-password"
                    required
                  />

                </div>

                {state.error && (
                  <div className="alert alert-danger py-2">
                    <i className="bi bi-exclamation-circle me-2" />
                    {state.error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={pending}
                  className="btn btn-success btn-lg
                    w-100 fw-semibold">

                  {pending ? (
                    <>
                      <span className="spinner-border
                        spinner-border-sm me-2" />
                      Memproses...
                    </>
                  ) : (
                    <>
                      <i className="bi bi-box-arrow-in-right me-2" />
                      Login Sekarang
                    </>
                  )}

                </button>

              </form>

              <hr className="my-4" />

              <p className="text-center text-muted small mb-0">
                Sistem Informasi Manajemen Pondok Pesantren
              </p>

            </div>
          </div>

        </div>
      </div>
    </div>
  );
}