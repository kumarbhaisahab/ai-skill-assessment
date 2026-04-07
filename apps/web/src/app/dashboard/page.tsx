"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { signOut } from "@/lib/firebase";
import { api } from "@/lib/api";

interface Challenge {
  id: string;
  title: string;
  description: string;
  language: string;
}

interface Session {
  id: string;
  challengeId: string;
  startTime: string;
  endTime: string | null;
  challenge: Challenge;
}

export default function DashboardPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [starting, setStarting] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [user, loading, router]);

  useEffect(() => {
    if (user) {
      api.getChallenges().then((res) => setChallenges(res.data as Challenge[])).catch(console.error);
      api.getSessions().then((res) => setSessions(res.data as Session[])).catch(console.error);
    }
  }, [user]);

  const startChallenge = async (challengeId: string) => {
    setStarting(challengeId);
    try {
      const res = await api.startSession(challengeId);
      const session = res.data as { id: string };
      router.push(`/workspace/${session.id}`);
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
      <nav className="border-b border-gray-800 bg-gray-900/50 backdrop-blur sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <h1 className="text-xl font-bold text-white">AI Skill Assessment</h1>
          <div className="flex items-center gap-4">
            <span className="text-sm text-gray-400">{user.email}</span>
            <button
              onClick={() => signOut().then(() => router.push("/login"))}
              className="text-sm text-gray-400 hover:text-white transition"
            >
              Sign Out
            </button>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-6 py-10">
        <section className="mb-12">
          <h2 className="text-2xl font-bold text-white mb-6">Challenges</h2>
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {challenges.map((c) => (
              <div
                key={c.id}
                className="bg-gray-900 border border-gray-800 rounded-xl p-6 hover:border-gray-700 transition"
              >
                <div className="flex items-start justify-between mb-3">
                  <h3 className="text-lg font-semibold text-white">{c.title}</h3>
                  <span
                    className={`text-xs px-2 py-1 rounded-full border ${langColors[c.language] || "bg-gray-500/10 text-gray-400 border-gray-500/20"}`}
                  >
                    {c.language}
                  </span>
                </div>
                <p className="text-gray-400 text-sm mb-6 line-clamp-3 whitespace-pre-line">
                  {c.description.split("\n").slice(0, 3).join("\n")}
                </p>
                <button
                  onClick={() => startChallenge(c.id)}
                  disabled={starting === c.id}
                  className="w-full bg-brand-600 hover:bg-brand-700 text-white font-medium rounded-lg px-4 py-2.5 transition disabled:opacity-50"
                >
                  {starting === c.id ? "Starting..." : "Start Challenge"}
                </button>
              </div>
            ))}
          </div>
        </section>

        {sessions.length > 0 && (
          <section>
            <h2 className="text-2xl font-bold text-white mb-6">Your Sessions</h2>
            <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-800">
                    <th className="text-left px-6 py-3 text-sm font-medium text-gray-400">Challenge</th>
                    <th className="text-left px-6 py-3 text-sm font-medium text-gray-400">Started</th>
                    <th className="text-left px-6 py-3 text-sm font-medium text-gray-400">Status</th>
                    <th className="text-right px-6 py-3 text-sm font-medium text-gray-400">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {sessions.map((s) => (
                    <tr key={s.id} className="border-b border-gray-800/50 hover:bg-gray-800/30">
                      <td className="px-6 py-4 text-sm text-white">{s.challenge.title}</td>
                      <td className="px-6 py-4 text-sm text-gray-400">
                        {new Date(s.startTime).toLocaleDateString()} {new Date(s.startTime).toLocaleTimeString()}
                      </td>
                      <td className="px-6 py-4 text-sm">
                        {s.endTime ? (
                          <span className="text-green-400">Completed</span>
                        ) : (
                          <span className="text-yellow-400">In Progress</span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-sm text-right space-x-3">
                        {!s.endTime && (
                          <button
                            onClick={() => router.push(`/workspace/${s.id}`)}
                            className="text-brand-500 hover:text-brand-400"
                          >
                            Resume
                          </button>
                        )}
                        <button
                          onClick={() => router.push(`/replay/${s.id}`)}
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
