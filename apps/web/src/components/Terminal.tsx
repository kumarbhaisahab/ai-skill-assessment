"use client";

import { useState, useRef, useEffect } from "react";

interface LogEntry {
  type: "input" | "output" | "error";
  text: string;
  timestamp: Date;
}

interface Props {
  onExecute: (command: string) => Promise<{ output: string; exitCode: number }>;
}

export default function Terminal({ onExecute }: Props) {
  const [input, setInput] = useState("");
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [running, setRunning] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cmd = input.trim();
    if (!cmd) return;

    setLogs((prev) => [...prev, { type: "input", text: `$ ${cmd}`, timestamp: new Date() }]);
    setInput("");
    setRunning(true);

    try {
      const result = await onExecute(cmd);
      setLogs((prev) => [
        ...prev,
        {
          type: result.exitCode === 0 ? "output" : "error",
          text: result.output || "(no output)",
          timestamp: new Date(),
        },
      ]);
    } catch {
      setLogs((prev) => [
        ...prev,
        { type: "error", text: "Execution failed", timestamp: new Date() },
      ]);
    } finally {
      setRunning(false);
      inputRef.current?.focus();
    }
  };

  return (
    <div
      className="h-full flex flex-col bg-[#1e1e1e] font-mono text-sm"
      onClick={() => inputRef.current?.focus()}
    >
      <div className="flex-1 overflow-auto p-3 space-y-1">
        {logs.length === 0 && (
          <div className="text-gray-600">Terminal ready. Type a command and press Enter.</div>
        )}
        {logs.map((log, i) => (
          <div
            key={i}
            className={
              log.type === "input"
                ? "text-green-400"
                : log.type === "error"
                  ? "text-red-400"
                  : "text-gray-300"
            }
          >
            <pre className="whitespace-pre-wrap break-all">{log.text}</pre>
          </div>
        ))}
        {running && <div className="text-yellow-400 animate-pulse">Running...</div>}
        <div ref={bottomRef} />
      </div>
      <form onSubmit={handleSubmit} className="border-t border-gray-700 flex">
        <span className="px-3 py-2 text-green-400">$</span>
        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={running}
          className="flex-1 bg-transparent py-2 pr-3 text-white outline-none disabled:opacity-50"
          placeholder="Enter command..."
          autoFocus
        />
      </form>
    </div>
  );
}
