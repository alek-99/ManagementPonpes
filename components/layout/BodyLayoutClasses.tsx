"use client";

import { useEffect } from "react";

const CLASSES = ["layout-fixed", "fixed-header", "sidebar-expand-lg", "bg-body-tertiary"];

export default function BodyLayoutClasses() {
  useEffect(() => {
    document.body.classList.add(...CLASSES);
    return () => document.body.classList.remove(...CLASSES);
  }, []);

  return null;
}