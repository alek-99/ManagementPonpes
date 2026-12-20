"use client";

import { useEffect } from "react";

export default function AdminLTEClient() {
  useEffect(() => {
    import("bootstrap/dist/js/bootstrap.bundle.min.js");
    import("admin-lte/dist/js/adminlte.js");
  }, []);

  return null;
}