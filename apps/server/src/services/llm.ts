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
    this.model =
      process.env.OPENROUTER_MODEL || "mistralai/mistral-7b-instruct";
  }

  async *streamResponse(
    prompt: string,
    context?: string
  ): AsyncGenerator<string> {
    const messages: LLMMessage[] = [
      {
        role: "system",
        content:
          "You are a helpful coding assistant. Help the user solve programming tasks. Be concise and provide working code.",
      },
    ];

    if (context) {
      messages.push({
        role: "user",
        content: `Here is the current code context:\n\`\`\`\n${context}\n\`\`\``,
      });
    }

    messages.push({ role: "user", content: prompt });

    const response = await fetch(OPENROUTER_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "http://localhost:3000",
        "X-Title": "AI Skill Assessment",
      },
      body: JSON.stringify({
        model: this.model,
        messages,
        stream: true,
      }),
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`OpenRouter API error: ${response.status} - ${text}`);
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

  async getFullResponse(prompt: string, context?: string): Promise<string> {
    let full = "";
    for await (const chunk of this.streamResponse(prompt, context)) {
      full += chunk;
    }
    return full;
  }
}

export const llmService = new LLMService();
