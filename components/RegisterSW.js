"use client";

import { useEffect } from "react";
import { withBase } from "../lib/base-path.js";

export default function RegisterSW() {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register(withBase("/sw.js")).catch(() => {});
    }
  }, []);
  return null;
}
