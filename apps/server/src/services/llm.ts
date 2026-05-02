import { DEFAULT_MODEL, isAllowedModel, MODEL_FALLBACK_ORDER } from "./models";
const OPENROUTER_API_URL = "https://openrouter.ai/api/v1/chat/completions";

interface LLMMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export class LLMService {
  private apiKey: string;
  private model: string;

  constructor() {
    this.apiKey = process.env.OPENROUTER_API_KEY || "";
    this.model = process.env.OPENROUTER_MODEL || DEFAULT_MODEL;
  }

  private async createStreamingResponse(
    model: string,
    messages: LLMMessage[]
  ) {
    const response = await fetch(OPENROUTER_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "http://localhost:3000",
        "X-Title": "AI Skill Assessment",
      },
      body: JSON.stringify({
        model,
        messages,
        stream: true,
      }),
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`OpenRouter API error: ${response.status} - ${text}`);
    }

    return response;
  }

  private buildModelAttemptOrder(requestedModel?: string) {
    const preferred = isAllowedModel(requestedModel) ? requestedModel : this.model;
    return [preferred, ...MODEL_FALLBACK_ORDER].filter(
      (candidate, index, array): candidate is string =>
        Boolean(candidate) && array.indexOf(candidate) === index
    );
  }

  private shouldFallback(error: unknown) {
    if (!(error instanceof Error)) return false;
    return (
      error.message.includes("OpenRouter API error: 429") ||
      error.message.includes("OpenRouter API error: 404")
    );
  }

  async *streamResponse(
    prompt: string,
    context?: string,
    model?: string
  ): AsyncGenerator<string> {
    const messages: LLMMessage[] = [
      {
        role: "system",
        content: [
          "You are a helpful coding assistant inside an interview workspace.",
          "You can inspect project files from the context the user sends you.",
          "Write the human-facing part of your reply like a teammate, not like a generic AI assistant.",
          "Use short natural prose with plain sentences.",
          "Do not use markdown bullets, numbered lists, bold markers, headings, or code fences in the human-facing explanation unless the user explicitly asks for them.",
          "Do not paste full code into the human-facing explanation.",
          "First explain the problem briefly, then say what you changed.",
          "Do not enumerate file-by-file edits in the human-facing explanation.",
          "When you want to change files or run terminal commands, append exactly one machine-readable action block at the end of your response.",
          "Preferred format is a fenced JSON block like this:",
          "```json\n{\"summary\":\"short summary\",\"edits\":[{\"filePath\":\"server.js\",\"content\":\"full new file contents\",\"explanation\":\"optional reason\"}],\"commands\":[{\"command\":\"npm test\",\"reason\":\"optional reason\"}]}\n```",
          "XML is also accepted if you prefer:",
          "<assistant_actions>{\"summary\":\"short summary\",\"edits\":[{\"filePath\":\"server.js\",\"content\":\"full new file contents\",\"explanation\":\"optional reason\"}],\"commands\":[{\"command\":\"npm test\",\"reason\":\"optional reason\"}]}</assistant_actions>",
          "Rules:",
          "- Always return valid JSON inside the machine-readable block.",
          "- `edits` must contain the full replacement content for each file you want changed.",
          "- `commands` should only include commands you truly need to run.",
          "- If you do not need edits or commands, still include the block with empty arrays.",
          "- Keep your normal explanation outside the machine-readable block.",
          "- Keep the `summary` field plain and human, without markdown.",
        ].join("\n"),
      },
    ];

    if (context) {
      messages.push({
        role: "user",
        content: `Here is the current code context:\n\`\`\`\n${context}\n\`\`\``,
      });
    }

    messages.push({ role: "user", content: prompt });
    let response: Response | null = null;
    let lastError: unknown = null;
    const attemptedModels = this.buildModelAttemptOrder(model);

    for (const candidateModel of attemptedModels) {
      try {
        response = await this.createStreamingResponse(candidateModel, messages);
        break;
      } catch (error) {
        lastError = error;
        if (!this.shouldFallback(error)) {
          throw error;
        }
      }
    }

    if (!response) {
      throw lastError instanceof Error ? lastError : new Error("LLM request failed");
    }

    const reader = response.body?.getReader();
    if (!reader) throw new Error("No response body");

    const decoder = new TextDecoder();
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
        if (data === "[DONE]") return;

        try {
          const parsed = JSON.parse(data);
          const content = parsed.choices?.[0]?.delta?.content;
          if (content) yield content;
        } catch {
          // skip malformed chunks
        }
      }
    }
  }

  async getFullResponse(prompt: string, context?: string, model?: string): Promise<string> {
    let full = "";
    for await (const chunk of this.streamResponse(prompt, context, model)) {
      full += chunk;
    }
    return full;
  }
}

export const llmService = new LLMService();
