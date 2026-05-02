"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { api } from "@/lib/api";
import type { LeaderboardEntry } from "@ai-assess/types";

export default function LeaderboardPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);

  useEffect(() => {
    if (!authLoading && !user) router.replace("/login");
  }, [authLoading, user, router]);

  useEffect(() => {
    if (!user) return;
    api.getLeaderboard().then((res) => setEntries(res.data)).catch(console.error);
  }, [user]);

  return (
    <div className="min-h-screen app-page py-10">
      <button onClick={() => router.push("/dashboard")} className="text-sm text-gray-400 hover:text-white">
        &larr; Dashboard
      </button>
      <div className="mt-6 mb-8">
        <h1 className="text-4xl font-bold text-white">Leaderboard</h1>
        <p className="text-gray-400 mt-2">
          Rankings prioritize solved challenges first, then average score quality.
        </p>
      </div>
      <div className="app-panel rounded-3xl overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-gray-800">
              <th className="px-6 py-4 text-left text-sm text-gray-500">Rank</th>
              <th className="px-6 py-4 text-left text-sm text-gray-500">User</th>
              <th className="px-6 py-4 text-left text-sm text-gray-500">Solved</th>
              <th className="px-6 py-4 text-left text-sm text-gray-500">Avg Score</th>
              <th className="px-6 py-4 text-left text-sm text-gray-500">Avg Quality</th>
              <th className="px-6 py-4 text-left text-sm text-gray-500">Tokens</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => (
              <tr key={entry.userId} className="border-b border-gray-800/70 hover:bg-gray-800/30">
                <td className="px-6 py-4 text-white font-semibold">#{entry.rank}</td>
                <td className="px-6 py-4">
                  <button
                    onClick={() => router.push(`/profile/${entry.username}`)}
                    className="text-left"
                  >
                    <div className="text-white">{entry.displayName || entry.username}</div>
                    <div className="text-xs text-gray-500">@{entry.username}</div>
                  </button>
                </td>
                <td className="px-6 py-4 text-gray-300">{entry.solvedCount}</td>
                <td className="px-6 py-4 text-gray-300">{entry.averageScore.toFixed(1)}</td>
                <td className="px-6 py-4 text-gray-300">{entry.averageQualityScore.toFixed(1)}</td>
                <td className="px-6 py-4 text-gray-300">{entry.approxTokensUsed.toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
