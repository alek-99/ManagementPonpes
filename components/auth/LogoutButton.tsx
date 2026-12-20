"use client";

import { logoutAction } from "@/app/actions/auth";

export default function LogoutButton() {
  return (
    <form action={logoutAction}>
      <button
        type="submit"
        className="btn btn-outline-danger"
      >
        <i className="bi bi-box-arrow-right me-2" />
        Logout
      </button>
    </form>
  );
}