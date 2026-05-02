"use client";

import { useEffect } from "react";
import { getFirebaseAnalytics } from "@/lib/firebase";

export default function AnalyticsBootstrap() {
  useEffect(() => {
    getFirebaseAnalytics().catch(() => null);
  }, []);

  return null;
}
