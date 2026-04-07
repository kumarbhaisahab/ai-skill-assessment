"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { api } from "@/lib/api";

interface PromptLog {
  id: string;
  prompt: string;
  response: string;
  timestamp: string;
}

interface CodeSnapshot {
  id: string;
  code: string;
  filename: string;
  timestamp: string;
}

interface CommandLog {
  id: string;
  command: string;
  output: string;
  exitCode: number;
  timestamp: string;
}

interface Challenge {
  title: string;
  language: string;
}

interface UserInfo {
  email: string;
}

interface SessionData {
  id: string;
  startTime: string;
  endTime: string | null;
  challenge: Challenge;
  user: UserInfo;
  prompts: PromptLog[];
  snapshots: CodeSnapshot[];
  commands: CommandLog[];
}

type TimelineItem =
  | { type: "prompt"; data: PromptLog; timestamp: string }
  | { type: "snapshot"; data: CodeSnapshot; timestamp: string }
  | { type: "command"; data: CommandLog; timestamp: string };

export default function ReplayPage() {
  const params = useParams();
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [session, setSession] = useState<SessionData | null>(null);
  const [selectedItem, setSelectedItem] = useState<TimelineItem | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authLoading && !user) router.replace("/login");
  }, [user, authLoading, router]);

  useEffect(() => {
    if (user) {
      api
        .getSession(params.sessionId as string)
        .then((res) => {
          setSession(res.data as SessionData);
        })
        .catch(() => router.replace("/dashboard"))
        .finally(() => setLoading(false));
    }
  }, [params.sessionId, user, router]);

  if (loading || authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-pulse text-gray-400">Loading replay...</div>
      </div>
    );
  }

  if (!session) return null;

  const timeline: TimelineItem[] = [
    ...session.prompts.map((p) => ({ type: "prompt" as const, data: p, timestamp: p.timestamp })),
    ...session.snapshots.map((s) => ({ type: "snapshot" as const, data: s, timestamp: s.timestamp })),
    ...session.commands.map((c) => ({ type: "command" as const, data: c, timestamp: c.timestamp })),
  ].sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

  const duration = session.endTime
    ? Math.round(
        (new Date(session.endTime).getTime() - new Date(session.startTime).getTime()) / 60000
      )
    : null;

  const typeStyles = {
    prompt: { bg: "bg-purple-500/10", border: "border-purple-500/30", text: "text-purple-400", label: "Prompt" },
    snapshot: { bg: "bg-blue-500/10", border: "border-blue-500/30", text: "text-blue-400", label: "Code Change" },
    command: { bg: "bg-green-500/10", border: "border-green-500/30", text: "text-green-400", label: "Command" },
  };

  return (
    <div className="min-h-screen">
      <nav className="border-b border-gray-800 bg-gray-900/50 backdrop-blur sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button onClick={() => router.push("/dashboard")} className="text-gray-400 hover:text-white text-sm">
              &larr; Dashboard
            </button>
            <span className="text-gray-600">|</span>
            <span className="text-white font-medium">Session Replay</span>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-6 py-8">
        {/* Session summary */}
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 mb-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            <div>
              <div className="text-xs text-gray-500 uppercase tracking-wide mb-1">Challenge</div>
              <div className="text-white font-medium">{session.challenge.title}</div>
            </div>
            <div>
              <div className="text-xs text-gray-500 uppercase tracking-wide mb-1">Candidate</div>
              <div className="text-white">{session.user.email}</div>
            </div>
            <div>
              <div className="text-xs text-gray-500 uppercase tracking-wide mb-1">Duration</div>
              <div className="text-white">{duration ? `${duration} min` : "In progress"}</div>
            </div>
            <div>
              <div className="text-xs text-gray-500 uppercase tracking-wide mb-1">Activity</div>
              <div className="text-white">
                {session.prompts.length} prompts, {session.snapshots.length} saves, {session.commands.length} commands
              </div>
            </div>
          </div>
        </div>

        <div className="flex gap-8">
          {/* Timeline */}
          <div className="w-96 flex-shrink-0">
            <h2 className="text-lg font-semibold text-white mb-4">Timeline</h2>
            <div className="space-y-2">
              {timeline.length === 0 && (
                <div className="text-gray-500 text-sm">No activity recorded</div>
              )}
              {timeline.map((item, i) => {
                const style = typeStyles[item.type];
                const time = new Date(item.timestamp).toLocaleTimeString();
                const isSelected = selectedItem === item;
                return (
                  <button
                    key={i}
                    onClick={() => setSelectedItem(item)}
                    className={`w-full text-left rounded-lg border p-3 transition ${
                      isSelected
                        ? `${style.bg} ${style.border}`
                        : "border-gray-800 hover:border-gray-700"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className={`text-xs font-medium ${style.text}`}>{style.label}</span>
                      <span className="text-xs text-gray-500">{time}</span>
                    </div>
                    <div className="text-sm text-gray-300 truncate">
                      {item.type === "prompt"
                        ? item.data.prompt
                        : item.type === "command"
                          ? `$ ${item.data.command}`
                          : `${item.data.filename}`}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Detail panel */}
          <div className="flex-1 min-w-0">
            <h2 className="text-lg font-semibold text-white mb-4">Detail View</h2>
            {!selectedItem ? (
              <div className="bg-gray-900 border border-gray-800 rounded-xl p-8 text-center text-gray-500">
                Select a timeline event to view details
              </div>
            ) : selectedItem.type === "prompt" ? (
              <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 space-y-4">
                <div>
                  <div className="text-xs text-purple-400 font-medium mb-2">USER PROMPT</div>
                  <pre className="bg-gray-800 rounded-lg p-4 text-sm text-gray-200 whitespace-pre-wrap">
                    {selectedItem.data.prompt}
                  </pre>
                </div>
                <div>
                  <div className="text-xs text-purple-400 font-medium mb-2">AI RESPONSE</div>
                  <pre className="bg-gray-800 rounded-lg p-4 text-sm text-gray-200 whitespace-pre-wrap max-h-96 overflow-auto">
                    {selectedItem.data.response}
                  </pre>
                </div>
              </div>
            ) : selectedItem.type === "command" ? (
              <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 space-y-4">
                <div>
                  <div className="text-xs text-green-400 font-medium mb-2">COMMAND</div>
                  <pre className="bg-gray-800 rounded-lg p-4 text-sm text-green-300 font-mono">
                    $ {selectedItem.data.command}
                  </pre>
                </div>
                <div>
                  <div className="text-xs text-green-400 font-medium mb-2">
                    OUTPUT (exit code: {selectedItem.data.exitCode})
                  </div>
                  <pre className="bg-gray-800 rounded-lg p-4 text-sm text-gray-200 whitespace-pre-wrap max-h-96 overflow-auto font-mono">
                    {selectedItem.data.output || "(no output)"}
                  </pre>
                </div>
              </div>
            ) : (
              <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
                <div className="text-xs text-blue-400 font-medium mb-2">
                  CODE SNAPSHOT — {selectedItem.data.filename}
                </div>
                <pre className="bg-gray-800 rounded-lg p-4 text-sm text-gray-200 whitespace-pre-wrap max-h-[600px] overflow-auto font-mono">
                  {selectedItem.data.code}
                </pre>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
