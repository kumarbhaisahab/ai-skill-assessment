"use client";

import { useEffect, useState, useCallback, useMemo, useRef, useTransition } from "react";
import { useParams, useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import FileExplorer from "@/components/FileExplorer";
import Terminal, { type TerminalLogEntry } from "@/components/Terminal";
import ChatPanel from "@/components/ChatPanel";
import { useAuth } from "@/lib/auth-context";
import { api } from "@/lib/api";
import type {
  AgentActionEnvelope,
  AgentCommandAction,
  AgentPermissionMode,
  ChallengeInfo,
  CodeSnapshotInfo,
  EvaluateSubmissionResponse,
  ModelOption,
  SessionInfo,
  WorkspaceFile,
} from "@ai-assess/types";

const CodeEditor = dynamic(() => import("@/components/CodeEditor"), { ssr: false });
const ACTION_BLOCK_REGEX = /<assistant_actions>([\s\S]*?)<\/assistant_actions>/i;
const JSON_CODE_BLOCK_REGEX = /```(?:json)?\s*([\s\S]*?)```/gi;
const ACTION_BLOCK_START_REGEX = /\n```(?:json)?\s*$|\n<assistant_actions>|\{\s*"summary"\s*:/i;

interface Session extends SessionInfo {
  challenge: ChallengeInfo;
  snapshots?: CodeSnapshotInfo[];
}

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  fileChanges?: Array<{
    filePath: string;
    addedLines: number;
    removedLines: number;
  }>;
}

interface FileNode {
  name: string;
  type: "file" | "folder";
  children?: FileNode[];
}

function createLogId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function countLineChanges(before: string, after: string) {
  const beforeLines = before.split("\n");
  const afterLines = after.split("\n");
  const rows = beforeLines.length + 1;
  const cols = afterLines.length + 1;
  const dp = Array.from({ length: rows }, () => Array<number>(cols).fill(0));

  for (let i = 1; i < rows; i += 1) {
    for (let j = 1; j < cols; j += 1) {
      if (beforeLines[i - 1] === afterLines[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
      }
    }
  }

  const common = dp[rows - 1][cols - 1];
  return {
    removedLines: beforeLines.length - common,
    addedLines: afterLines.length - common,
  };
}

function buildWorkspaceTree(files: WorkspaceFile[]) {
  const root: FileNode[] = [];

  for (const file of files) {
    const parts = file.path.split("/").filter(Boolean);
    let level = root;

    parts.forEach((part, index) => {
      const isFile = index === parts.length - 1;
      let node = level.find((candidate) => candidate.name === part);
      if (!node) {
        node = {
          name: part,
          type: isFile ? "file" : "folder",
          ...(isFile ? {} : { children: [] }),
        };
        level.push(node);
      }

      if (!isFile) {
        if (!node.children) node.children = [];
        level = node.children;
      }
    });
  }

  return root;
}

function buildWorkspaceContext(files: WorkspaceFile[], activeFile: string) {
  const fileList = files.map((file) => `- ${file.path}`).join("\n");
  const fileContents = files
    .map(
      (file) =>
        `FILE: ${file.path}\n\`\`\`\n${file.content}\n\`\`\``
    )
    .join("\n\n");

  return [
    `Active file: ${activeFile}`,
    "Workspace files:",
    fileList,
    "",
    "Workspace contents:",
    fileContents,
  ].join("\n");
}

function parseAssistantResponse(content: string) {
  const normalizeActions = (parsed: Partial<AgentActionEnvelope> | null | undefined) => ({
    summary: parsed?.summary,
    edits: Array.isArray(parsed?.edits) ? parsed.edits : [],
    commands: Array.isArray(parsed?.commands) ? parsed.commands : [],
  });

  const xmlMatch = content.match(ACTION_BLOCK_REGEX);
  if (xmlMatch) {
    try {
      return {
        visibleContent: content.replace(ACTION_BLOCK_REGEX, "").trim(),
        actions: normalizeActions(JSON.parse(xmlMatch[1]) as Partial<AgentActionEnvelope>),
      };
    } catch {
      // fall through to alternate formats
    }
  }

  const fencedBlocks = [...content.matchAll(JSON_CODE_BLOCK_REGEX)];
  for (let index = fencedBlocks.length - 1; index >= 0; index -= 1) {
    const block = fencedBlocks[index];
    const candidate = block[1]?.trim();
    if (!candidate) continue;
    try {
      const parsed = JSON.parse(candidate) as Partial<AgentActionEnvelope>;
      if (Array.isArray(parsed.edits) || Array.isArray(parsed.commands)) {
        return {
          visibleContent: content.replace(block[0], "").trim(),
          actions: normalizeActions(parsed),
        };
      }
    } catch {
      // keep checking
    }
  }

  const trimmed = content.trim();
  try {
    const parsed = JSON.parse(trimmed) as Partial<AgentActionEnvelope>;
    if (Array.isArray(parsed.edits) || Array.isArray(parsed.commands)) {
      return {
        visibleContent: parsed.summary || "",
        actions: normalizeActions(parsed),
      };
    }
  } catch {
    // ignore
  }

  return {
    visibleContent: trimmed,
    actions: { summary: undefined, edits: [], commands: [] } satisfies AgentActionEnvelope,
  };
}

function getStreamingVisibleAssistantText(content: string) {
  const xmlIndex = content.search(/<assistant_actions>/i);
  const fencedIndex = content.search(/\n```(?:json)?/i);
  const rawJsonIndex = content.search(/\{\s*"summary"\s*:/i);

  const indices = [xmlIndex, fencedIndex, rawJsonIndex].filter((index) => index >= 0);
  if (indices.length === 0) {
    return content;
  }

  return content.slice(0, Math.min(...indices)).trimEnd();
}

export default function WorkspacePage() {
  const params = useParams();
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const sessionId = params.sessionId as string;

  const [session, setSession] = useState<Session | null>(null);
  const [models, setModels] = useState<ModelOption[]>([]);
  const [workspaceFiles, setWorkspaceFiles] = useState<WorkspaceFile[]>([]);
  const [activeFile, setActiveFile] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [terminalLogs, setTerminalLogs] = useState<TerminalLogEntry[]>([]);
  const [pendingCommands, setPendingCommands] = useState<AgentCommandAction[]>([]);
  const [permissionMode, setPermissionMode] = useState<AgentPermissionMode>("ask");
  const [streaming, setStreaming] = useState(false);
  const [terminalRunning, setTerminalRunning] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showDescription, setShowDescription] = useState(true);
  const [evaluation, setEvaluation] = useState<EvaluateSubmissionResponse | null>(null);
  const [runningEvaluation, setRunningEvaluation] = useState(false);
  const [modelSaving, startModelSaving] = useTransition();

  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSavedCodeRef = useRef<Record<string, string>>({});
  const workspaceFilesRef = useRef<WorkspaceFile[]>([]);
  const permissionModeRef = useRef<AgentPermissionMode>("ask");

  const currentFile = workspaceFiles.find((file) => file.path === activeFile);
  const currentCode = currentFile?.content || "";
  const fileTree = useMemo(() => buildWorkspaceTree(workspaceFiles), [workspaceFiles]);

  useEffect(() => {
    workspaceFilesRef.current = workspaceFiles;
  }, [workspaceFiles]);

  useEffect(() => {
    permissionModeRef.current = permissionMode;
    if (typeof window !== "undefined") {
      window.localStorage.setItem("agent-permission-mode", permissionMode);
    }
  }, [permissionMode]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedMode = window.localStorage.getItem("agent-permission-mode");
      if (savedMode === "allow" || savedMode === "ask") {
        setPermissionMode(savedMode);
      }
    }
  }, []);

  useEffect(() => {
    if (!authLoading && !user) router.replace("/login");
  }, [user, authLoading, router]);

  useEffect(() => {
    if (!user) return;

    setLoadError(null);

    Promise.allSettled([
      api.getSession(sessionId),
      api.getModels(),
      api.getWorkspaceFiles(sessionId),
    ])
      .then(([sessionRes, modelsRes, filesRes]) => {
        if (sessionRes.status !== "fulfilled") {
          throw sessionRes.reason;
        }

        const loadedSession = sessionRes.value.data as Session;
        const fallbackFiles =
          loadedSession.snapshots && loadedSession.snapshots.length > 0
            ? Array.from(
                new Map(
                  [...loadedSession.snapshots]
                    .reverse()
                    .map((snapshot) => [
                      snapshot.filename,
                      { path: snapshot.filename, content: snapshot.code },
                    ])
                ).values()
              )
            : [
                {
                  path:
                    loadedSession.challenge.language === "python" ? "process.py" : "server.js",
                  content: loadedSession.challenge.starterCode,
                },
              ];

        const loadedFiles =
          filesRes.status === "fulfilled" && filesRes.value.data.length > 0
            ? filesRes.value.data
            : fallbackFiles;

        setSession(loadedSession);
        setModels(modelsRes.status === "fulfilled" ? modelsRes.value.data : []);
        setWorkspaceFiles(loadedFiles);
        workspaceFilesRef.current = loadedFiles;
        lastSavedCodeRef.current = Object.fromEntries(
          loadedFiles.map((file) => [file.path, file.content])
        );
        setActiveFile(loadedFiles[0]?.path || "");

        if (filesRes.status === "rejected") {
          setLoadError("Sandbox files could not be loaded, so the workspace opened from the saved snapshot instead.");
        } else if (modelsRes.status === "rejected") {
          setLoadError("Model list could not be loaded. You can still work in the editor.");
        }
      })
      .catch((error) => {
        console.error(error);
        setLoadError(
          error instanceof Error ? error.message : "Failed to load workspace."
        );
      })
      .finally(() => setLoading(false));
  }, [sessionId, user, router]);

  const saveSnapshotForFile = useCallback(
    async (file: WorkspaceFile) => {
      await api.saveSnapshot(sessionId, file.content, file.path);
      lastSavedCodeRef.current[file.path] = file.content;
    },
    [sessionId]
  );

  const autoSave = useCallback(
    (file: WorkspaceFile) => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        if (file.content !== lastSavedCodeRef.current[file.path]) {
          void saveSnapshotForFile(file).catch(console.error);
        }
      }, 5000);
    },
    [saveSnapshotForFile]
  );

  const handleCodeChange = useCallback(
    (value: string) => {
      setWorkspaceFiles((prev) => {
        const next = prev.map((file) =>
          file.path === activeFile ? { ...file, content: value } : file
        );
        const changedFile = next.find((file) => file.path === activeFile);
        if (changedFile) {
          workspaceFilesRef.current = next;
          autoSave(changedFile);
        }
        return next;
      });
    },
    [activeFile, autoSave]
  );

  const appendTerminalLog = useCallback((entry: Omit<TerminalLogEntry, "id">) => {
    setTerminalLogs((prev) => [...prev, { ...entry, id: createLogId() }]);
  }, []);

  const executeTerminalCommand = useCallback(
    async (command: string, source: "user" | "assistant" = "user") => {
      appendTerminalLog({
        source,
        type: "input",
        text: `${source === "assistant" ? "[AI] " : ""}$ ${command}`,
      });
      setTerminalRunning(true);

      try {
        const res = await api.executeCommand(sessionId, command, workspaceFilesRef.current);
        appendTerminalLog({
          source,
          type: res.data.exitCode === 0 ? "output" : "error",
          text: res.data.output || "(no output)",
        });
      } catch (error) {
        appendTerminalLog({
          source,
          type: "error",
          text: error instanceof Error ? error.message : "Execution failed",
        });
      } finally {
        setTerminalRunning(false);
      }
    },
    [appendTerminalLog, sessionId]
  );

  const applyAssistantEdits = useCallback(
    async (actions: AgentActionEnvelope) => {
      if (!actions.edits.length) return [];

      const previousContents = new Map(
        workspaceFilesRef.current.map((file) => [file.path, file.content])
      );

      setWorkspaceFiles((prev) => {
        const next = [...prev];

        for (const edit of actions.edits) {
          const existingIndex = next.findIndex((file) => file.path === edit.filePath);
          if (existingIndex >= 0) {
            next[existingIndex] = { path: edit.filePath, content: edit.content };
          } else {
            next.push({ path: edit.filePath, content: edit.content });
          }
        }

        workspaceFilesRef.current = next;
        return next;
      });

      const changedFiles = actions.edits.map((edit) => ({
        path: edit.filePath,
        content: edit.content,
      }));

      await Promise.all(changedFiles.map((file) => saveSnapshotForFile(file))).catch(console.error);
      await api.syncWorkspaceFiles(sessionId, workspaceFilesRef.current).catch(console.error);

      appendTerminalLog({
        source: "system",
        type: "output",
        text: `Applied AI edits to ${changedFiles.map((file) => file.path).join(", ")}`,
      });

      if (changedFiles[0]) {
        setActiveFile(changedFiles[0].path);
      }

      return changedFiles.map((file) => {
        const previousContent = previousContents.get(file.path) || "";
        const counts = countLineChanges(previousContent, file.content);
        return {
          filePath: file.path,
          addedLines: counts.addedLines,
          removedLines: counts.removedLines,
        };
      });
    },
    [appendTerminalLog, saveSnapshotForFile, sessionId]
  );

  const queueOrRunAssistantCommands = useCallback(
    async (commands: AgentCommandAction[]) => {
      if (!commands.length) return;

      if (permissionModeRef.current === "allow") {
        for (const command of commands) {
          await executeTerminalCommand(command.command, "assistant");
        }
        return;
      }

      setPendingCommands((prev) => [...prev, ...commands]);
      appendTerminalLog({
        source: "system",
        type: "output",
        text: `${commands.length} AI command${commands.length === 1 ? "" : "s"} waiting for permission.`,
      });
    },
    [appendTerminalLog, executeTerminalCommand]
  );

  const handlePrompt = useCallback(
    async (prompt: string) => {
      if (!session) return;

      setMessages((prev) => [...prev, { role: "user", content: prompt }]);
      setStreaming(true);

      let assistantContent = "";
      setMessages((prev) => [...prev, { role: "assistant", content: "" }]);

      try {
        await api.streamPrompt(
          sessionId,
          prompt,
          buildWorkspaceContext(workspaceFilesRef.current, activeFile),
          session.selectedModel,
          (chunk) => {
            assistantContent += chunk;
            setMessages((prev) => {
              const updated = [...prev];
              const nextVisibleContent = ACTION_BLOCK_START_REGEX.test(assistantContent)
                ? getStreamingVisibleAssistantText(assistantContent)
                : assistantContent;
              updated[updated.length - 1] = {
                role: "assistant",
                content: nextVisibleContent,
              };
              return updated;
            });
          }
        );

        const parsed = parseAssistantResponse(assistantContent);
        const fileChanges = await applyAssistantEdits(parsed.actions);
        await queueOrRunAssistantCommands(parsed.actions.commands);

        setMessages((prev) => {
          const updated = [...prev];
          updated[updated.length - 1] = {
            role: "assistant",
            content:
              parsed.visibleContent ||
              parsed.actions.summary ||
              "I fixed the issue and applied the changes.",
            fileChanges,
          };
          return updated;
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
    [activeFile, applyAssistantEdits, queueOrRunAssistantCommands, session, sessionId]
  );

  const handleModelChange = useCallback(
    (selectedModel: string) => {
      if (!session || selectedModel === session.selectedModel) return;

      setSession((prev) => (prev ? { ...prev, selectedModel } : prev));
      startModelSaving(() => {
        api.updateSessionModel(sessionId, selectedModel).catch((error) => {
          console.error(error);
        });
      });
    },
    [session, sessionId]
  );

  const handleEvaluate = useCallback(async () => {
    if (!activeFile) return;

    setRunningEvaluation(true);
    try {
      const current = workspaceFilesRef.current.find((file) => file.path === activeFile);
      if (current) {
        await saveSnapshotForFile(current).catch(console.error);
      }
      const res = await api.evaluateSubmission(sessionId, current?.content || "", activeFile);
      setEvaluation(res.data);
    } catch (error) {
      console.error("Evaluation failed:", error);
    } finally {
      setRunningEvaluation(false);
    }
  }, [activeFile, saveSnapshotForFile, sessionId]);

  const handleApproveCommand = useCallback(
    async (command: AgentCommandAction) => {
      setPendingCommands((prev) => prev.filter((item) => item !== command));
      await executeTerminalCommand(command.command, "assistant");
    },
    [executeTerminalCommand]
  );

  const handleRejectCommand = useCallback(
    (command: AgentCommandAction) => {
      setPendingCommands((prev) => prev.filter((item) => item !== command));
      appendTerminalLog({
        source: "system",
        type: "error",
        text: `Rejected AI command: ${command.command}`,
      });
    },
    [appendTerminalLog]
  );

  const handleEndSession = async () => {
    await Promise.all(
      workspaceFilesRef.current.map((file) =>
        saveSnapshotForFile(file).catch(console.error)
      )
    );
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

  return (
    <div className="h-screen flex flex-col bg-slate-950 text-white">
      <div className="h-14 border-b border-slate-800 bg-slate-950/90 backdrop-blur flex items-center justify-between px-5">
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.push("/dashboard")}
            className="text-slate-400 hover:text-white text-sm"
          >
            &larr; Dashboard
          </button>
          <span className="text-slate-700">|</span>
          <span className="font-medium text-sm">{session.challenge.title}</span>
          <span className="text-xs text-slate-400">
            {session.challenge.difficulty} · {session.challenge.category}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleEvaluate}
            disabled={runningEvaluation}
            className="text-xs bg-brand-600 text-white hover:bg-brand-700 rounded px-3 py-1.5 transition disabled:opacity-50"
          >
            {runningEvaluation ? "Scoring..." : "Run Benchmarks"}
          </button>
          <button
            onClick={() => setShowDescription(!showDescription)}
            className="text-xs text-slate-300 hover:text-white border border-slate-700 rounded px-2 py-1.5"
          >
            {showDescription ? "Hide" : "Show"} Brief
          </button>
          <button
            onClick={handleEndSession}
            className="text-xs bg-rose-500/10 text-rose-300 hover:bg-rose-500/20 border border-rose-500/20 rounded px-3 py-1.5 transition"
          >
            End Session
          </button>
        </div>
      </div>

      {showDescription && (
        <div className="border-b border-slate-800 bg-slate-900/70 px-6 py-3 text-sm text-slate-200 max-h-40 overflow-auto">
          <pre className="whitespace-pre-wrap font-sans">{session.challenge.description}</pre>
        </div>
      )}

      {loadError && (
        <div className="border-b border-amber-500/20 bg-amber-500/10 px-6 py-3 text-sm text-amber-100">
          {loadError}
        </div>
      )}

      {evaluation && (
        <div className="border-b border-slate-800 bg-slate-950 px-6 py-3 text-sm">
          <div className="flex flex-wrap gap-4 text-slate-300">
            <span>
              Tests: <strong className="text-white">{evaluation.testsPassed}/{evaluation.testsTotal}</strong>
            </span>
            <span>
              Quality: <strong className="text-white">{evaluation.qualityScore.toFixed(1)}</strong>
            </span>
            <span>
              Speed: <strong className="text-white">{evaluation.speedScore.toFixed(1)}</strong>
            </span>
            <span>
              Efficiency: <strong className="text-white">{evaluation.efficiencyScore.toFixed(1)}</strong>
            </span>
            <span>
              Overall: <strong className="text-emerald-400">{evaluation.overallScore.toFixed(1)}</strong>
            </span>
          </div>
        </div>
      )}

      <div className="flex-1 flex overflow-hidden">
        <div className="w-64 flex-shrink-0">
          <FileExplorer files={fileTree} activeFile={activeFile} onSelect={setActiveFile} />
        </div>

        <div className="flex-1 flex flex-col min-w-0 border-x border-slate-800">
          <div className="flex items-center justify-between border-b border-slate-800 bg-slate-950/80 px-4 py-2 text-xs text-slate-400">
            <span>{activeFile || "No file selected"}</span>
            <span>{session.challenge.language}</span>
          </div>
          <div className="flex-1 min-h-0">
            <CodeEditor
              code={currentCode}
              language={activeFile.endsWith(".py") ? "python" : "javascript"}
              onChange={handleCodeChange}
            />
          </div>
          <div className="h-80 border-t border-slate-800">
            <Terminal
              logs={terminalLogs}
              running={terminalRunning}
              permissionMode={permissionMode}
              pendingCommands={pendingCommands}
              onExecute={executeTerminalCommand}
              onPermissionModeChange={setPermissionMode}
              onApproveCommand={handleApproveCommand}
              onRejectCommand={handleRejectCommand}
            />
          </div>
        </div>

        <div className="w-[28rem] flex-shrink-0">
          <ChatPanel
            messages={messages}
            onSendPrompt={handlePrompt}
            streaming={streaming}
            models={models}
            selectedModel={session.selectedModel}
            onChangeModel={handleModelChange}
            modelUpdating={modelSaving}
          />
        </div>
      </div>
    </div>
  );
}
