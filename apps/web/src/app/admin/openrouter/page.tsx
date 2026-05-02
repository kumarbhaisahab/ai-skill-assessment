"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { api } from "@/lib/api";

type KeyStatus = {
  label?: string;
  limit?: number | null;
  limit_remaining?: number | null;
  usage?: number;
  usage_daily?: number;
  usage_weekly?: number;
  usage_monthly?: number;
  byok_usage?: number;
  is_free_tier?: boolean;
  include_byok_in_limit?: boolean;
};

export default function OpenRouterAdminPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const [status, setStatus] = useState<KeyStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  useEffect(() => {
    if (!user) return;
    api
      .getOpenRouterKeyStatus()
      .then((res) => setStatus(res.data))
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load key status"));
  }, [user]);

  return (
    <div className="min-h-screen app-page py-10">
      <button onClick={() => router.push("/dashboard")} className="text-sm text-gray-400 hover:text-white">
        &larr; Dashboard
      </button>
      <div className="mt-6 mb-8">
        <h1 className="text-4xl font-bold text-white">OpenRouter Key Status</h1>
        <p className="text-gray-400 mt-2">
          Server-side view of the current key limit, remaining allowance, and usage counters.
        </p>
      </div>

      {error ? (
        <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-5 text-red-200">
          {error}
        </div>
      ) : !status ? (
        <div className="text-gray-400">Loading key status...</div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          <Stat label="Label" value={status.label || "Unnamed key"} />
          <Stat label="Free Tier" value={String(Boolean(status.is_free_tier))} />
          <Stat label="Limit" value={formatUsd(status.limit)} />
          <Stat label="Remaining" value={formatUsd(status.limit_remaining)} />
          <Stat label="Usage Total" value={formatUsd(status.usage)} />
          <Stat label="Usage Daily" value={formatUsd(status.usage_daily)} />
          <Stat label="Usage Weekly" value={formatUsd(status.usage_weekly)} />
          <Stat label="Usage Monthly" value={formatUsd(status.usage_monthly)} />
          <Stat label="BYOK Usage" value={formatUsd(status.byok_usage)} />
          <Stat
            label="BYOK Counts Toward Limit"
            value={String(Boolean(status.include_byok_in_limit))}
          />
        </div>
      )}
    </div>
  );
}

function formatUsd(value: number | null | undefined) {
  if (value === null || value === undefined) return "Unlimited / n/a";
  return `$${value.toFixed(2)}`;
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="app-panel rounded-2xl p-5">
      <div className="text-xs uppercase tracking-wide text-gray-500 mb-2">{label}</div>
      <div className="text-xl font-semibold text-white">{value}</div>
    </div>
  );
}
