import type { ModelOption } from "@ai-assess/types";

export const MODEL_OPTIONS: ModelOption[] = [
  {
    id: "meta-llama/llama-3.3-70b-instruct:free",
    label: "Llama 3.3 70B",
    category: "General",
    description: "Best all-around free fallback for chat and summaries.",
  },
  {
    id: "mistralai/mistral-small-3.1-24b-instruct:free",
    label: "Mistral Small 3.1",
    category: "General",
    description: "Fast lightweight model for routine help.",
  },
  {
    id: "openai/gpt-oss-120b:free",
    label: "GPT-OSS 120B",
    category: "General",
    description: "Open-weight OpenAI model for broad assistant work.",
  },
  {
    id: "qwen/qwen3-coder:free",
    label: "Qwen3 Coder 480B",
    category: "Coding",
    description: "Strongest free coding-focused option in the curated list.",
  },
  {
    id: "mistralai/devstral-small:free",
    label: "Devstral 2",
    category: "Coding",
    description: "Helpful for multi-file implementation tasks.",
  },
  {
    id: "deepseek/deepseek-r1:free",
    label: "DeepSeek R1",
    category: "Reasoning",
    description: "Strong reasoning model that also performs well on code.",
  },
  {
    id: "arcee-ai/arcee-trinity-large:free",
    label: "Arcee Trinity Large",
    category: "Reasoning",
    description: "Good fit for workflow-heavy and agentic prompts.",
  },
  {
    id: "stepfun-ai/step-3.5-flash:free",
    label: "Step 3.5 Flash",
    category: "Reasoning",
    description: "Fast reasoning-oriented fallback.",
  },
  {
    id: "nvidia/llama-3.1-nemotron-ultra-253b-v1:free",
    label: "NVIDIA Nemotron 3 Super",
    category: "Long Context",
    description: "Designed for larger-context agent-style tasks.",
  },
  {
    id: "nvidia/llama-3.1-nemotron-nano-8b-v1:free",
    label: "Nemotron Nano 30B",
    category: "Long Context",
    description: "Lightweight option for agent-like workflows.",
  },
  {
    id: "meta-llama/llama-3.2-3b-instruct:free",
    label: "Llama 3.2 3B",
    category: "Fast / Lightweight",
    description: "Minimal-cost option for quick edits and formatting.",
  },
  {
    id: "qwen/qwen-2.5-7b-instruct:free",
    label: "Qwen Small",
    category: "Fast / Lightweight",
    description: "Small quick model for inexpensive help.",
  },
  {
    id: "google/gemma-2-9b-it:free",
    label: "Gemma",
    category: "Fast / Lightweight",
    description: "Compact model for short low-cost prompts.",
  },
];

export const DEFAULT_MODEL = MODEL_OPTIONS[0].id;

export const MODEL_FALLBACK_ORDER = [
  "qwen/qwen3-coder:free",
  "meta-llama/llama-3.3-70b-instruct:free",
  "mistralai/mistral-small-3.1-24b-instruct:free",
  "openai/gpt-oss-120b:free",
  "deepseek/deepseek-r1:free",
  "meta-llama/llama-3.2-3b-instruct:free",
  "google/gemma-2-9b-it:free",
];

export const TEMPORARILY_DISABLED_MODELS = new Set<string>([
  "nvidia/llama-3.1-nemotron-ultra-253b-v1:free",
]);

export function getSelectableModels() {
  return MODEL_OPTIONS.filter((option) => !TEMPORARILY_DISABLED_MODELS.has(option.id));
}

export function isAllowedModel(model?: string | null) {
  if (!model) return false;
  return MODEL_OPTIONS.some((option) => option.id === model);
}
