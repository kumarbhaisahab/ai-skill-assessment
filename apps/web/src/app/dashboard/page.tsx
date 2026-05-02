"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { signOut } from "@/lib/firebase";
import { api } from "@/lib/api";
import type { ChallengeInfo, SessionInfo, UserInfo } from "@ai-assess/types";

export default function DashboardPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [viewer, setViewer] = useState<UserInfo | null>(null);
  const [challenges, setChallenges] = useState<ChallengeInfo[]>([]);
  const [sessions, setSessions] = useState<SessionInfo[]>([]);
  const [starting, setStarting] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [user, loading, router]);

  useEffect(() => {
    if (!user) return;

    setLoadError(null);

    Promise.allSettled([api.getMe(), api.getChallenges(), api.getSessions()]).then(
      ([meRes, challengeRes, sessionRes]) => {
        if (meRes.status === "fulfilled") {
          setViewer(meRes.value.data);
        }

        if (challengeRes.status === "fulfilled") {
          setChallenges(challengeRes.value.data);
        }

        if (sessionRes.status === "fulfilled") {
          setSessions(sessionRes.value.data);
        }

        const firstError = [meRes, challengeRes, sessionRes].find(
          (result): result is PromiseRejectedResult => result.status === "rejected"
        );

        if (firstError) {
          console.error(firstError.reason);
          setLoadError(
            firstError.reason instanceof Error
              ? firstError.reason.message
              : "Failed to load dashboard data"
          );
        }
      }
    );
  }, [user]);

  const startChallenge = async (challengeId: string) => {
    setStarting(challengeId);
    try {
      const res = await api.startSession(challengeId);
      router.push(`/workspace/${res.data.id}`);
    } catch (err) {
      console.error("Failed to start session:", err);
      setStarting(null);
    }
  };

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-pulse text-gray-400">Loading...</div>
      </div>
    );
  }

  const langColors: Record<string, string> = {
    javascript: "bg-yellow-500/10 text-yellow-400 border-yellow-500/20",
    python: "bg-blue-500/10 text-blue-400 border-blue-500/20",
  };

  return (
    <div className="min-h-screen">
      <nav className="border-b border-white/10 bg-slate-950/45 backdrop-blur sticky top-0 z-10">
        <div className="app-page app-page-inner py-4 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-white">AI Skill Assessment</h1>
            <p className="text-sm text-gray-500">
              Practice, benchmark, and review AI-assisted problem solving.
            </p>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              <div className="text-sm text-gray-300">{viewer?.displayName || user.email}</div>
              <div className="text-xs text-gray-500">@{viewer?.username || "candidate"}</div>
            </div>
            <button
              onClick={() => signOut().then(() => router.push("/login"))}
              className="text-sm text-gray-400 hover:text-white transition"
            >
              Sign Out
            </button>
          </div>
        </div>
      </nav>

      <main className="app-page app-page-inner py-10 space-y-12">
        {loadError && (
          <div className="rounded-2xl border border-red-500/30 bg-red-500/10 px-5 py-4 text-sm text-red-200">
            Dashboard data failed to load: {loadError}
          </div>
        )}

        <section className="grid gap-4 md:grid-cols-4">
          <button
            onClick={() => viewer && router.push(`/profile/${viewer.username}`)}
            className="app-panel rounded-2xl p-5 text-left hover:border-gray-600/50 transition"
          >
            <div className="text-xs uppercase tracking-wide text-gray-500 mb-2">Profile</div>
            <div className="text-lg font-semibold text-white">Your Stats</div>
          </button>
          <button
            onClick={() => router.push("/leaderboard")}
            className="app-panel rounded-2xl p-5 text-left hover:border-gray-600/50 transition"
          >
            <div className="text-xs uppercase tracking-wide text-gray-500 mb-2">Ranking</div>
            <div className="text-lg font-semibold text-white">Leaderboard</div>
          </button>
          <button
            onClick={() => router.push("/suggest")}
            className="app-panel rounded-2xl p-5 text-left hover:border-gray-600/50 transition"
          >
            <div className="text-xs uppercase tracking-wide text-gray-500 mb-2">Community</div>
            <div className="text-lg font-semibold text-white">Suggest a Task</div>
          </button>
          {viewer?.role === "recruiter" ? (
            <div className="grid gap-4">
              <button
                onClick={() => router.push("/admin/suggestions")}
                className="app-panel rounded-2xl p-5 text-left hover:border-gray-600/50 transition"
              >
                <div className="text-xs uppercase tracking-wide text-gray-500 mb-2">Admin</div>
                <div className="text-lg font-semibold text-white">Review Suggestions</div>
              </button>
              <button
                onClick={() => router.push("/admin/openrouter")}
                className="app-panel rounded-2xl p-5 text-left hover:border-gray-600/50 transition"
              >
                <div className="text-xs uppercase tracking-wide text-gray-500 mb-2">AI Ops</div>
                <div className="text-lg font-semibold text-white">OpenRouter Status</div>
              </button>
            </div>
          ) : (
            <div className="app-panel rounded-2xl p-5">
              <div className="text-xs uppercase tracking-wide text-gray-500 mb-2">Workspace</div>
              <div className="text-sm text-gray-400">
                Every run is scored on quality, speed, and token efficiency.
              </div>
            </div>
          )}
        </section>

        <section>
          <h2 className="text-2xl font-bold text-white mb-6">Challenges</h2>
          {challenges.length === 0 ? (
            <div className="app-panel rounded-2xl px-6 py-8 text-sm text-gray-400">
              No challenges are available yet.
            </div>
          ) : (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {challenges.map((challenge) => (
                <div
                  key={challenge.id}
                  className="app-panel rounded-2xl p-6 hover:border-gray-600/50 transition"
                >
                  <div className="flex items-start justify-between mb-3 gap-3">
                    <div>
                      <h3 className="text-lg font-semibold text-white">{challenge.title}</h3>
                      <div className="text-xs text-gray-500 mt-1">
                        {challenge.difficulty} · {challenge.category}
                      </div>
                    </div>
                    <span
                      className={`text-xs px-2 py-1 rounded-full border ${langColors[challenge.language] || "bg-gray-500/10 text-gray-400 border-gray-500/20"}`}
                    >
                      {challenge.language}
                    </span>
                  </div>
                  <p className="text-gray-400 text-sm mb-6 line-clamp-4 whitespace-pre-line">
                    {challenge.description.split("\n").slice(0, 4).join("\n")}
                  </p>
                  <div className="flex gap-3">
                    <button
                      onClick={() => startChallenge(challenge.id)}
                      disabled={starting === challenge.id}
                      className="flex-1 bg-brand-600 hover:bg-brand-700 text-white font-medium rounded-lg px-4 py-2.5 transition disabled:opacity-50"
                    >
                      {starting === challenge.id ? "Starting..." : "Start Challenge"}
                    </button>
                    <button
                      onClick={() => router.push(`/challenge/${challenge.id}`)}
                      className="rounded-lg border border-gray-700 px-4 py-2.5 text-sm text-gray-300 hover:text-white hover:border-gray-500 transition"
                    >
                      View
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {sessions.length > 0 && (
          <section>
            <h2 className="text-2xl font-bold text-white mb-6">Your Sessions</h2>
            <div className="app-panel rounded-2xl overflow-hidden">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-800">
                    <th className="text-left px-6 py-3 text-sm font-medium text-gray-400">Challenge</th>
                    <th className="text-left px-6 py-3 text-sm font-medium text-gray-400">Started</th>
                    <th className="text-left px-6 py-3 text-sm font-medium text-gray-400">Score</th>
                    <th className="text-left px-6 py-3 text-sm font-medium text-gray-400">Status</th>
                    <th className="text-right px-6 py-3 text-sm font-medium text-gray-400">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {sessions.map((session) => (
                    <tr key={session.id} className="border-b border-gray-800/50 hover:bg-gray-800/30">
                      <td className="px-6 py-4 text-sm text-white">{session.challenge?.title}</td>
                      <td className="px-6 py-4 text-sm text-gray-400">
                        {new Date(session.startTime).toLocaleDateString()} {new Date(session.startTime).toLocaleTimeString()}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-300">
                        {session.overallScore ? session.overallScore.toFixed(1) : "Not scored yet"}
                      </td>
                      <td className="px-6 py-4 text-sm">
                        {session.endTime ? (
                          <span className="text-green-400">Completed</span>
                        ) : (
                          <span className="text-yellow-400">In Progress</span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-sm text-right space-x-3">
                        {!session.endTime && (
                          <button
                            onClick={() => router.push(`/workspace/${session.id}`)}
                            className="text-brand-500 hover:text-brand-400"
                          >
                            Resume
                          </button>
                        )}
                        <button
                          onClick={() => router.push(`/replay/${session.id}`)}
                          className="text-gray-400 hover:text-white"
                        >
                          Replay
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
