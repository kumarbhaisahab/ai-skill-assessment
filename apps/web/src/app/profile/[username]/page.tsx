"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { api } from "@/lib/api";
import type { ProfileSummary } from "@ai-assess/types";

export default function ProfilePage() {
  const params = useParams();
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [profile, setProfile] = useState<ProfileSummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authLoading && !user) router.replace("/login");
  }, [authLoading, user, router]);

  useEffect(() => {
    if (!user) return;
    api
      .getProfile(params.username as string)
      .then((res) => setProfile(res.data))
      .catch(() => router.replace("/dashboard"))
      .finally(() => setLoading(false));
  }, [params.username, user, router]);

  if (loading || authLoading) {
    return <div className="min-h-screen flex items-center justify-center text-gray-400">Loading profile...</div>;
  }

  if (!profile) return null;

  return (
    <div className="min-h-screen app-page py-10 space-y-8">
      <button onClick={() => router.push("/dashboard")} className="text-sm text-gray-400 hover:text-white">
        &larr; Dashboard
      </button>

      <section className="app-panel rounded-3xl p-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="text-sm text-gray-500">@{profile.user.username}</div>
            <h1 className="text-4xl font-bold text-white mt-2">
              {profile.user.displayName || profile.user.username}
            </h1>
            <p className="text-gray-400 mt-3 max-w-2xl">
              {profile.user.bio || "No bio added yet. This profile will grow with every evaluated submission."}
            </p>
          </div>
          <div className="text-right">
            <div className="text-sm text-gray-500">Current Rank</div>
            <div className="text-4xl font-bold text-emerald-400">#{profile.rank}</div>
          </div>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-5">
        <StatCard label="Solved" value={String(profile.solvedCount)} />
        <StatCard label="Attempts" value={String(profile.attemptedCount)} />
        <StatCard label="Acceptance" value={`${profile.acceptanceRate.toFixed(1)}%`} />
        <StatCard label="Avg Score" value={profile.averageScore.toFixed(1)} />
        <StatCard label="Tokens Used" value={profile.approxTokensUsed.toLocaleString()} />
      </section>

      <section className="grid gap-8 lg:grid-cols-[1.2fr,0.8fr]">
        <div className="rounded-3xl border border-gray-800 bg-gray-900 p-6">
          <h2 className="text-xl font-semibold text-white mb-4">Recent Evaluated Submissions</h2>
          <div className="space-y-3">
            {profile.recentSubmissions.length === 0 && (
              <div className="text-sm text-gray-500">No evaluated submissions yet.</div>
            )}
            {profile.recentSubmissions.map((submission) => (
              <div key={submission.id} className="rounded-2xl border border-gray-800 p-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="text-white font-medium">{submission.challenge?.title}</div>
                    <div className="text-xs text-gray-500 mt-1">
                      {new Date(submission.createdAt).toLocaleString()} · {submission.model || "default model"}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-emerald-400 font-semibold">{submission.overallScore.toFixed(1)}</div>
                    <div className="text-xs text-gray-500">
                      {submission.testsPassed}/{submission.testsTotal} tests
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-6">
          <div className="rounded-3xl border border-gray-800 bg-gray-900 p-6">
            <h2 className="text-xl font-semibold text-white mb-4">Score Breakdown</h2>
            <div className="space-y-3 text-sm">
              <MetricRow label="Quality" value={profile.averageQualityScore} />
              <MetricRow label="Speed" value={profile.averageSpeedScore} />
              <MetricRow label="Efficiency" value={profile.averageEfficiencyScore} />
            </div>
          </div>
          <div className="rounded-3xl border border-gray-800 bg-gray-900 p-6">
            <h2 className="text-xl font-semibold text-white mb-4">Strongest Categories</h2>
            <div className="space-y-3">
              {profile.strengths.length === 0 && (
                <div className="text-sm text-gray-500">Solve and score challenges to populate this view.</div>
              )}
              {profile.strengths.map((strength) => (
                <div key={strength.category} className="flex items-center justify-between text-sm">
                  <span className="text-gray-300 capitalize">{strength.category}</span>
                  <span className="text-white">
                    {strength.averageScore.toFixed(1)} · {strength.solves} solves
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="app-panel rounded-2xl p-5">
      <div className="text-xs uppercase tracking-wide text-gray-500 mb-2">{label}</div>
      <div className="text-2xl font-semibold text-white">{value}</div>
    </div>
  );
}

function MetricRow({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-gray-400">{label}</span>
      <span className="text-white">{value.toFixed(1)}</span>
    </div>
  );
}
