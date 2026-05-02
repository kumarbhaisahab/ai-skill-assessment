"use client";

import { useRef, useEffect, useState } from "react";
import type { AgentCommandAction, AgentPermissionMode } from "@ai-assess/types";

export interface TerminalLogEntry {
  id: string;
  source: "user" | "assistant" | "system";
  type: "input" | "output" | "error";
  text: string;
}

interface Props {
  logs: TerminalLogEntry[];
  running: boolean;
  permissionMode: AgentPermissionMode;
  pendingCommands: AgentCommandAction[];
  onExecute: (command: string, source?: "user" | "assistant") => Promise<void>;
  onPermissionModeChange: (mode: AgentPermissionMode) => void;
  onApproveCommand: (command: AgentCommandAction) => Promise<void>;
  onRejectCommand: (command: AgentCommandAction) => void;
}

export default function Terminal({
  logs,
  running,
  permissionMode,
  pendingCommands,
  onExecute,
  onPermissionModeChange,
  onApproveCommand,
  onRejectCommand,
}: Props) {
  const [input, setInput] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs, pendingCommands, running]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cmd = input.trim();
    if (!cmd || running) return;

    setInput("");
    await onExecute(cmd, "user");
    inputRef.current?.focus();
  };

  return (
    <div
      className="h-full flex flex-col bg-slate-950/80 font-mono text-sm"
      onClick={() => inputRef.current?.focus()}
    >
      <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2 text-xs">
        <div className="text-slate-400">Sandbox Terminal</div>
        <div className="flex items-center gap-2 text-slate-400">
          <span>Model Permissions</span>
          <div className="inline-flex rounded-lg border border-slate-700 bg-slate-900 p-1">
            <button
              type="button"
              onClick={() => onPermissionModeChange("ask")}
              className={`rounded-md px-2 py-1 transition ${
                permissionMode === "ask"
                  ? "bg-brand-600 text-white"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Ask Every Time
            </button>
            <button
              type="button"
              onClick={() => onPermissionModeChange("allow")}
              className={`rounded-md px-2 py-1 transition ${
                permissionMode === "allow"
                  ? "bg-emerald-600 text-white"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Allow Every Time
            </button>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-auto px-4 py-3 space-y-2">
        {logs.length === 0 && (
          <div className="text-slate-500">
            Terminal ready. You or the model can run commands inside the sandbox.
          </div>
        )}

        {logs.map((log) => (
          <div
            key={log.id}
            className={
              log.type === "input"
                ? log.source === "assistant"
                  ? "text-cyan-300"
                  : "text-emerald-400"
                : log.type === "error"
                  ? "text-rose-300"
                  : "text-slate-200"
            }
          >
            <pre className="whitespace-pre-wrap break-all">{log.text}</pre>
          </div>
        ))}

        {pendingCommands.length > 0 && (
          <div className="space-y-2 rounded-xl border border-amber-500/20 bg-amber-500/10 p-3">
            <div className="text-xs uppercase tracking-wide text-amber-200">
              Awaiting Permission
            </div>
            {pendingCommands.map((command) => (
              <div
                key={`${command.command}-${command.reason || ""}`}
                className="rounded-lg border border-amber-500/20 bg-slate-950/60 p-3"
              >
                <div className="text-amber-100">{command.command}</div>
                {command.reason && (
                  <div className="mt-1 text-xs text-amber-200/80">{command.reason}</div>
                )}
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => void onApproveCommand(command)}
                    className="rounded-md bg-emerald-600 px-3 py-1.5 text-xs text-white transition hover:bg-emerald-500"
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => onRejectCommand(command)}
                    className="rounded-md border border-slate-700 px-3 py-1.5 text-xs text-slate-300 transition hover:text-white"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {running && <div className="text-amber-300 animate-pulse">Running...</div>}
        <div ref={bottomRef} />
      </div>

      <form onSubmit={handleSubmit} className="border-t border-slate-800 flex bg-slate-950/80">
        <span className="px-3 py-3 text-emerald-400">$</span>
        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={running}
          className="flex-1 bg-transparent py-3 pr-4 text-white outline-none disabled:opacity-50"
          placeholder="Enter command..."
          autoFocus
        />
      </form>
    </div>
  );
}
