import { getIdToken } from "./firebase";
import type {
  ChallengeInfo,
  ChallengeSuggestionInfo,
  EvaluateSubmissionResponse,
  LeaderboardEntry,
  ModelOption,
  ProfileSummary,
  SessionInfo,
  SubmissionInfo,
  UserInfo,
  WorkspaceFile,
} from "@ai-assess/types";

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
  getMe: () => request<{ data: UserInfo }>("/auth/me"),

  getChallenges: () => request<{ data: ChallengeInfo[] }>("/challenges"),

  getChallenge: (id: string) => request<{ data: ChallengeInfo }>(`/challenges/${id}`),

  startSession: (challengeId: string, selectedModel?: string) =>
    request<{ data: SessionInfo }>("/session/start", {
      method: "POST",
      body: JSON.stringify({ challengeId, selectedModel }),
    }),

  updateSessionModel: (sessionId: string, selectedModel: string) =>
    request<{ data: SessionInfo }>(`/session/${sessionId}/model`, {
      method: "POST",
      body: JSON.stringify({ selectedModel }),
    }),

  getSession: (id: string) => request<{ data: SessionInfo & { submissions?: SubmissionInfo[] } }>(`/session/${id}`),

  getWorkspaceFiles: (sessionId: string) =>
    request<{ data: WorkspaceFile[] }>(`/session/${sessionId}/files`),

  syncWorkspaceFiles: (sessionId: string, files: WorkspaceFile[]) =>
    request<{ success: boolean }>(`/session/${sessionId}/files`, {
      method: "PUT",
      body: JSON.stringify({ files }),
    }),

  getSessions: () => request<{ data: SessionInfo[] }>("/session"),

  executeCommand: (sessionId: string, command: string, workspaceFiles?: WorkspaceFile[]) =>
    request<{ data: { output: string; exitCode: number } }>(
      `/session/${sessionId}/execute`,
      { method: "POST", body: JSON.stringify({ command, workspaceFiles }) }
    ),

  saveSnapshot: (sessionId: string, code: string, filename: string) =>
    request<{ data: unknown }>(`/session/${sessionId}/snapshot`, {
      method: "POST",
      body: JSON.stringify({ code, filename }),
    }),

  evaluateSubmission: (sessionId: string, code: string, filename: string) =>
    request<{ data: EvaluateSubmissionResponse }>(`/session/${sessionId}/evaluate`, {
      method: "POST",
      body: JSON.stringify({ code, filename }),
    }),

  endSession: (sessionId: string) =>
    request<{ data: SessionInfo }>(`/session/${sessionId}/end`, {
      method: "POST",
    }),

  getModels: () => request<{ data: ModelOption[] }>("/config/models"),

  getOpenRouterKeyStatus: () =>
    request<{ data: {
      label?: string;
      limit?: number | null;
      limit_remaining?: number | null;
      usage?: number;
      usage_daily?: number;
      usage_weekly?: number;
      usage_monthly?: number;
      byok_usage?: number;
      is_free_tier?: boolean;
      include_byok_in_limit?: boolean;
    } }>("/config/openrouter-key"),

  getLeaderboard: () => request<{ data: LeaderboardEntry[] }>("/profile/leaderboard"),

  getProfile: (username: string) =>
    request<{ data: ProfileSummary }>(`/profile/${username}`),

  submitSuggestion: (payload: {
    title: string;
    description: string;
    sampleInput?: string;
    sampleOutput?: string;
    interviewContext?: string;
    notes?: string;
  }) =>
    request<{ data: ChallengeSuggestionInfo }>("/suggestions", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getSuggestions: () => request<{ data: ChallengeSuggestionInfo[] }>("/suggestions"),

  reviewSuggestion: (
    suggestionId: string,
    payload: { status: "approved" | "rejected"; reviewerNotes?: string; createChallenge?: boolean }
  ) =>
    request<{ data: ChallengeSuggestionInfo }>(`/suggestions/${suggestionId}/review`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  async streamPrompt(
    sessionId: string,
    prompt: string,
    context: string | undefined,
    model: string | undefined,
    onChunk: (text: string) => void
  ): Promise<string> {
    const token = await getIdToken();
    const res = await fetch(`${API_URL}/session/${sessionId}/prompt`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ prompt, context, model }),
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
