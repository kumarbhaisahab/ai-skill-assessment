"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { api } from "@/lib/api";

interface Challenge {
  id: string;
  title: string;
  description: string;
  language: string;
  starterCode: string;
}

export default function ChallengePage() {
  const params = useParams();
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) router.replace("/login");
  }, [user, authLoading, router]);

  useEffect(() => {
    if (user) {
      api
        .getChallenge(params.id as string)
        .then((res) => setChallenge(res.data as Challenge))
        .catch(() => router.replace("/dashboard"));
    }
  }, [params.id, user, router]);

  const handleStart = async () => {
    if (!challenge) return;
    setStarting(true);
    try {
      const res = await api.startSession(challenge.id);
      const session = res.data as { id: string };
      router.push(`/workspace/${session.id}`);
    } catch (err) {
      console.error(err);
      setStarting(false);
    }
  };

  if (!challenge) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-pulse text-gray-400">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <nav className="border-b border-gray-800 bg-gray-900/50 backdrop-blur sticky top-0">
        <div className="max-w-4xl mx-auto px-6 py-4">
          <button onClick={() => router.push("/dashboard")} className="text-gray-400 hover:text-white text-sm">
            &larr; Back to Dashboard
          </button>
        </div>
      </nav>

      <main className="max-w-4xl mx-auto px-6 py-10">
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-3">
            <h1 className="text-3xl font-bold text-white">{challenge.title}</h1>
            <span className="text-xs px-2 py-1 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20">
              {challenge.language}
            </span>
          </div>
          <pre className="text-gray-300 whitespace-pre-wrap font-sans leading-relaxed">
            {challenge.description}
          </pre>
        </div>

        <div className="mb-8">
          <h2 className="text-lg font-semibold text-white mb-3">Starter Code</h2>
          <pre className="bg-gray-900 border border-gray-800 rounded-xl p-6 text-sm text-gray-300 overflow-auto">
            <code>{challenge.starterCode}</code>
          </pre>
        </div>

        <button
          onClick={handleStart}
          disabled={starting}
          className="bg-brand-600 hover:bg-brand-700 text-white font-medium rounded-lg px-8 py-3 transition disabled:opacity-50"
        >
          {starting ? "Starting workspace..." : "Start Challenge"}
        </button>
      </main>
    </div>
  );
}
