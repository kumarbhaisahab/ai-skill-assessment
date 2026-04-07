"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { api } from "@/lib/api";
import dynamic from "next/dynamic";
import FileExplorer from "@/components/FileExplorer";
import Terminal from "@/components/Terminal";
import ChatPanel from "@/components/ChatPanel";

const CodeEditor = dynamic(() => import("@/components/CodeEditor"), { ssr: false });

interface Challenge {
  title: string;
  description: string;
  starterCode: string;
  language: string;
}

interface Session {
  id: string;
  challenge: Challenge;
  containerId?: string;
}

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export default function WorkspacePage() {
  const params = useParams();
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const sessionId = params.sessionId as string;

  const [session, setSession] = useState<Session | null>(null);
  const [code, setCode] = useState("");
  const [activeFile, setActiveFile] = useState("main");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showDescription, setShowDescription] = useState(true);

  const saveTimerRef = useRef<ReturnType<typeof setTimeout>>();
  const lastSavedCodeRef = useRef("");

  useEffect(() => {
    if (!authLoading && !user) router.replace("/login");
  }, [user, authLoading, router]);

  useEffect(() => {
    if (!user) return;
    api
      .getSession(sessionId)
      .then((res) => {
        const s = res.data as Session;
        setSession(s);
        setCode(s.challenge.starterCode);
        lastSavedCodeRef.current = s.challenge.starterCode;
        const ext = s.challenge.language === "python" ? "process.py" : "server.js";
        setActiveFile(ext);
      })
      .catch(() => router.replace("/dashboard"))
      .finally(() => setLoading(false));
  }, [sessionId, user, router]);

  const autoSave = useCallback(
    (newCode: string) => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        if (newCode !== lastSavedCodeRef.current) {
          api.saveSnapshot(sessionId, newCode, activeFile).catch(console.error);
          lastSavedCodeRef.current = newCode;
        }
      }, 5000);
    },
    [sessionId, activeFile]
  );

  const handleCodeChange = useCallback(
    (value: string) => {
      setCode(value);
      autoSave(value);
    },
    [autoSave]
  );

  const handleExecute = useCallback(
    async (command: string) => {
      api.saveSnapshot(sessionId, code, activeFile).catch(console.error);
      const res = await api.executeCommand(sessionId, command);
      return res.data;
    },
    [sessionId, code, activeFile]
  );

  const handlePrompt = useCallback(
    async (prompt: string) => {
      setMessages((prev) => [...prev, { role: "user", content: prompt }]);
      setStreaming(true);

      let assistantContent = "";
      setMessages((prev) => [...prev, { role: "assistant", content: "" }]);

      try {
        await api.streamPrompt(sessionId, prompt, code, (chunk) => {
          assistantContent += chunk;
          setMessages((prev) => {
            const updated = [...prev];
            updated[updated.length - 1] = { role: "assistant", content: assistantContent };
            return updated;
          });
        });
      } catch {
        setMessages((prev) => {
          const updated = [...prev];
          updated[updated.length - 1] = {
            role: "assistant",
            content: assistantContent || "Sorry, I encountered an error. Please try again.",
          };
          return updated;
        });
      } finally {
        setStreaming(false);
      }
    },
    [sessionId, code]
  );

  const handleEndSession = async () => {
    await api.saveSnapshot(sessionId, code, activeFile).catch(console.error);
    await api.endSession(sessionId).catch(console.error);
    router.push("/dashboard");
  };

  if (loading || authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-pulse text-gray-400">Loading workspace...</div>
      </div>
    );
  }

  if (!session) return null;

  const files = [
    {
      name: session.challenge.language === "python" ? "process.py" : "server.js",
      type: "file" as const,
    },
    { name: "package.json", type: "file" as const },
  ];

  return (
    <div className="h-screen flex flex-col bg-[#1e1e1e]">
      {/* Top bar */}
      <div className="h-12 bg-gray-900 border-b border-gray-700 flex items-center justify-between px-4">
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.push("/dashboard")}
            className="text-gray-400 hover:text-white text-sm"
          >
            &larr; Dashboard
          </button>
          <span className="text-gray-600">|</span>
          <span className="text-white font-medium text-sm">{session.challenge.title}</span>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowDescription(!showDescription)}
            className="text-xs text-gray-400 hover:text-white border border-gray-700 rounded px-2 py-1"
          >
            {showDescription ? "Hide" : "Show"} Brief
          </button>
          <button
            onClick={handleEndSession}
            className="text-xs bg-red-500/10 text-red-400 hover:bg-red-500/20 border border-red-500/20 rounded px-3 py-1 transition"
          >
            End Session
          </button>
        </div>
      </div>

      {/* Description banner */}
      {showDescription && (
        <div className="bg-gray-900/80 border-b border-gray-700 px-6 py-3 text-sm text-gray-300 max-h-32 overflow-auto">
          <pre className="whitespace-pre-wrap font-sans">{session.challenge.description}</pre>
        </div>
      )}

      {/* Main workspace */}
      <div className="flex-1 flex overflow-hidden">
        {/* File explorer */}
        <div className="w-48 flex-shrink-0">
          <FileExplorer files={files} activeFile={activeFile} onSelect={setActiveFile} />
        </div>

        {/* Editor + Terminal */}
        <div className="flex-1 flex flex-col min-w-0">
          <div className="flex-1 min-h-0">
            <CodeEditor code={code} language={session.challenge.language} onChange={handleCodeChange} />
          </div>
          <div className="h-64 border-t border-gray-700">
            <Terminal onExecute={handleExecute} />
          </div>
        </div>

        {/* Chat panel */}
        <div className="w-96 flex-shrink-0 border-l border-gray-700">
          <ChatPanel messages={messages} onSendPrompt={handlePrompt} streaming={streaming} />
        </div>
      </div>
    </div>
  );
}
