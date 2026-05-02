"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useEffect } from "react";

export default function SuggestPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [interviewContext, setInterviewContext] = useState("");
  const [sampleInput, setSampleInput] = useState("");
  const [sampleOutput, setSampleOutput] = useState("");
  const [notes, setNotes] = useState("");
  const [status, setStatus] = useState<"idle" | "saving" | "saved">("idle");

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setStatus("saving");
    try {
      await api.submitSuggestion({
        title,
        description,
        interviewContext,
        sampleInput,
        sampleOutput,
        notes,
      });
      setStatus("saved");
      setTitle("");
      setDescription("");
      setInterviewContext("");
      setSampleInput("");
      setSampleOutput("");
      setNotes("");
    } catch (error) {
      console.error(error);
      setStatus("idle");
    }
  };

  return (
    <div className="min-h-screen app-page py-10">
      <button onClick={() => router.push("/dashboard")} className="text-sm text-gray-400 hover:text-white">
        &larr; Dashboard
      </button>
      <div className="mt-6 mb-8">
        <h1 className="text-4xl font-bold text-white">Suggest a Task</h1>
        <p className="text-gray-400 mt-2">
          Share interview-style prompts, practical tasks, or recurring questions your team has seen.
        </p>
      </div>
      <form onSubmit={handleSubmit} className="app-panel rounded-3xl p-8 space-y-5">
        <Field label="Title">
          <input value={title} onChange={(e) => setTitle(e.target.value)} required className="w-full rounded-xl border border-gray-700 bg-gray-950 px-4 py-3 text-white outline-none" />
        </Field>
        <Field label="Description">
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} required rows={5} className="w-full rounded-xl border border-gray-700 bg-gray-950 px-4 py-3 text-white outline-none" />
        </Field>
        <Field label="Interview Context">
          <textarea value={interviewContext} onChange={(e) => setInterviewContext(e.target.value)} rows={3} className="w-full rounded-xl border border-gray-700 bg-gray-950 px-4 py-3 text-white outline-none" />
        </Field>
        <div className="grid gap-5 md:grid-cols-2">
          <Field label="Sample Input">
            <textarea value={sampleInput} onChange={(e) => setSampleInput(e.target.value)} rows={4} className="w-full rounded-xl border border-gray-700 bg-gray-950 px-4 py-3 text-white outline-none" />
          </Field>
          <Field label="Sample Output">
            <textarea value={sampleOutput} onChange={(e) => setSampleOutput(e.target.value)} rows={4} className="w-full rounded-xl border border-gray-700 bg-gray-950 px-4 py-3 text-white outline-none" />
          </Field>
        </div>
        <Field label="Notes for Reviewers">
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} className="w-full rounded-xl border border-gray-700 bg-gray-950 px-4 py-3 text-white outline-none" />
        </Field>
        <div className="flex items-center justify-between">
          <div className="text-sm text-gray-500">
            {status === "saved" ? "Suggestion submitted for admin review." : "Admins can approve, reject, or convert submissions into challenges."}
          </div>
          <button type="submit" disabled={status === "saving"} className="rounded-xl bg-brand-600 px-5 py-3 text-white font-medium hover:bg-brand-700 transition disabled:opacity-50">
            {status === "saving" ? "Submitting..." : "Submit Suggestion"}
          </button>
        </div>
      </form>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <div className="text-sm font-medium text-gray-300 mb-2">{label}</div>
      {children}
    </label>
  );
}
