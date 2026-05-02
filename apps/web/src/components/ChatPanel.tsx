"use client";

import { useState, useRef, useEffect } from "react";
import type { ModelOption } from "@ai-assess/types";

interface Message {
  role: "user" | "assistant";
  content: string;
  fileChanges?: Array<{
    filePath: string;
    addedLines: number;
    removedLines: number;
  }>;
}

interface Props {
  onSendPrompt: (prompt: string) => Promise<void>;
  messages: Message[];
  streaming: boolean;
  models: ModelOption[];
  selectedModel: string;
  onChangeModel: (model: string) => void;
  modelUpdating?: boolean;
}

export default function ChatPanel({
  onSendPrompt,
  messages,
  streaming,
  models,
  selectedModel,
  onChangeModel,
  modelUpdating = false,
}: Props) {
  const [input, setInput] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streaming]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const prompt = input.trim();
    if (!prompt || streaming) return;
    setInput("");
    await onSendPrompt(prompt);
  };

  return (
    <div className="h-full flex flex-col bg-gray-900">
      <div className="px-4 py-3 border-b border-gray-700 space-y-3">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-green-400" />
          <span className="text-sm font-medium text-gray-300">LLM Assistant</span>
        </div>
        <div>
          <label className="block text-[11px] uppercase tracking-wide text-gray-500 mb-1">
            Model
          </label>
          <select
            value={selectedModel}
            onChange={(e) => onChangeModel(e.target.value)}
            disabled={streaming || modelUpdating}
            className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white outline-none"
          >
            {models.map((model) => (
              <option key={model.id} value={model.id}>
                {model.category} · {model.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-4 space-y-4">
        {messages.length === 0 && (
          <div className="text-center text-gray-500 mt-8">
            <p className="text-lg mb-2">Ask for help</p>
            <p className="text-sm">
              Use the AI assistant to help solve the challenge.
              <br />
              All prompts are tracked.
            </p>
          </div>
        )}
        {messages.map((msg, i) => (
          <div
            key={i}
            className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[85%] rounded-xl px-4 py-3 text-sm whitespace-pre-wrap ${
                msg.role === "user"
                  ? "bg-brand-600 text-white"
                  : "bg-gray-800 text-gray-200 border border-gray-700"
              }`}
            >
              {msg.content}
              {msg.role === "assistant" && msg.fileChanges && msg.fileChanges.length > 0 && (
                <div className="mt-3 space-y-2 border-t border-gray-700 pt-3">
                  {msg.fileChanges.map((change) => (
                    <div
                      key={`${change.filePath}-${change.addedLines}-${change.removedLines}`}
                      className="flex items-center justify-between gap-3 rounded-lg bg-black/20 px-3 py-2 text-xs"
                    >
                      <span className="font-medium text-gray-200">{change.filePath}</span>
                      <span className="flex items-center gap-2">
                        <span className="text-emerald-400">+{change.addedLines}</span>
                        <span className="text-rose-400">-{change.removedLines}</span>
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
        {streaming && (
          <div className="flex justify-start">
            <div className="bg-gray-800 border border-gray-700 rounded-xl px-4 py-3">
              <div className="flex gap-1">
                <span className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" />
                <span className="w-2 h-2 bg-gray-500 rounded-full animate-bounce [animation-delay:0.1s]" />
                <span className="w-2 h-2 bg-gray-500 rounded-full animate-bounce [animation-delay:0.2s]" />
              </div>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <form onSubmit={handleSubmit} className="p-3 border-t border-gray-700">
        <div className="flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={streaming}
            placeholder="Ask the AI assistant..."
            className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-white placeholder-gray-500 outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={streaming || !input.trim()}
            className="bg-brand-600 hover:bg-brand-700 text-white rounded-lg px-4 py-2.5 text-sm font-medium transition disabled:opacity-50"
          >
            Send
          </button>
        </div>
      </form>
    </div>
  );
}
