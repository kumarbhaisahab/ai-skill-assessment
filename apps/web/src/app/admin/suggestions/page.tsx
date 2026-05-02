"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { api } from "@/lib/api";
import type { ChallengeSuggestionInfo } from "@ai-assess/types";

export default function AdminSuggestionsPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [suggestions, setSuggestions] = useState<ChallengeSuggestionInfo[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!authLoading && !user) router.replace("/login");
  }, [authLoading, user, router]);

  useEffect(() => {
    if (!user) return;
    api.getSuggestions().then((res) => setSuggestions(res.data)).catch(() => router.replace("/dashboard"));
  }, [user, router]);

  const review = async (id: string, status: "approved" | "rejected", createChallenge = false) => {
    const res = await api.reviewSuggestion(id, {
      status,
      reviewerNotes: notes[id],
      createChallenge,
    });
    setSuggestions((prev) => prev.map((item) => (item.id === id ? res.data : item)));
  };

  return (
    <div className="min-h-screen app-page py-10">
      <button onClick={() => router.push("/dashboard")} className="text-sm text-gray-400 hover:text-white">
        &larr; Dashboard
      </button>
      <div className="mt-6 mb-8">
        <h1 className="text-4xl font-bold text-white">Suggestion Review Queue</h1>
        <p className="text-gray-400 mt-2">
          Evaluate community-submitted tasks before publishing them into the platform.
        </p>
      </div>
      <div className="space-y-5">
        {suggestions.map((suggestion) => (
          <div key={suggestion.id} className="app-panel rounded-3xl p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="text-xs uppercase tracking-wide text-gray-500 mb-2">
                  {suggestion.status}
                </div>
                <h2 className="text-2xl font-semibold text-white">{suggestion.title}</h2>
                <p className="text-sm text-gray-500 mt-1">
                  Submitted {new Date(suggestion.createdAt).toLocaleString()}
                </p>
              </div>
              <div className="text-sm text-gray-400">
                {suggestion.author?.displayName || suggestion.author?.email || "Unknown author"}
              </div>
            </div>
            <p className="text-gray-300 mt-4 whitespace-pre-wrap">{suggestion.description}</p>
            {suggestion.interviewContext && (
              <div className="mt-4">
                <div className="text-xs uppercase tracking-wide text-gray-500 mb-1">Interview Context</div>
                <p className="text-gray-400 whitespace-pre-wrap">{suggestion.interviewContext}</p>
              </div>
            )}
            <textarea
              value={notes[suggestion.id] ?? suggestion.reviewerNotes ?? ""}
              onChange={(e) => setNotes((prev) => ({ ...prev, [suggestion.id]: e.target.value }))}
              rows={3}
              placeholder="Reviewer notes"
              className="mt-5 w-full rounded-xl border border-gray-700 bg-gray-950 px-4 py-3 text-white outline-none"
            />
            <div className="mt-4 flex flex-wrap gap-3">
              <button
                onClick={() => review(suggestion.id, "approved", false)}
                className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-emerald-300"
              >
                Approve
              </button>
              <button
                onClick={() => review(suggestion.id, "approved", true)}
                className="rounded-xl bg-brand-600 px-4 py-2 text-white"
              >
                Approve + Create Challenge
              </button>
              <button
                onClick={() => review(suggestion.id, "rejected", false)}
                className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2 text-red-300"
              >
                Reject
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
