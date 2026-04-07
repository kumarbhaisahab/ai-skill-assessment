import { getIdToken } from "./firebase";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api";

async function authHeaders(): Promise<Record<string, string>> {
  const token = await getIdToken();
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = await authHeaders();
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: { ...headers, ...options.headers },
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: "Request failed" }));
    throw new Error(body.error || `HTTP ${res.status}`);
  }

  return res.json();
}

export const api = {
  getMe: () => request<{ data: unknown }>("/auth/me"),

  getChallenges: () => request<{ data: unknown[] }>("/challenges"),

  getChallenge: (id: string) => request<{ data: unknown }>(`/challenges/${id}`),

  startSession: (challengeId: string) =>
    request<{ data: unknown }>("/session/start", {
      method: "POST",
      body: JSON.stringify({ challengeId }),
    }),

  getSession: (id: string) => request<{ data: unknown }>(`/session/${id}`),

  getSessions: () => request<{ data: unknown[] }>("/session"),

  executeCommand: (sessionId: string, command: string) =>
    request<{ data: { output: string; exitCode: number } }>(
      `/session/${sessionId}/execute`,
      { method: "POST", body: JSON.stringify({ command }) }
    ),

  saveSnapshot: (sessionId: string, code: string, filename: string) =>
    request<{ data: unknown }>(`/session/${sessionId}/snapshot`, {
      method: "POST",
      body: JSON.stringify({ code, filename }),
    }),

  endSession: (sessionId: string) =>
    request<{ data: unknown }>(`/session/${sessionId}/end`, {
      method: "POST",
    }),

  async streamPrompt(
    sessionId: string,
    prompt: string,
    context: string | undefined,
    onChunk: (text: string) => void
  ): Promise<string> {
    const token = await getIdToken();
    const res = await fetch(`${API_URL}/session/${sessionId}/prompt`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ prompt, context }),
    });

    if (!res.ok) throw new Error("LLM request failed");

    const reader = res.body?.getReader();
    if (!reader) throw new Error("No response body");

    const decoder = new TextDecoder();
    let full = "";
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data: ")) continue;
        const data = trimmed.slice(6);
        if (data === "[DONE]") return full;

        try {
          const parsed = JSON.parse(data);
          if (parsed.content) {
            full += parsed.content;
            onChunk(parsed.content);
          }
        } catch {
          // skip
        }
      }
    }

    return full;
  },
};
