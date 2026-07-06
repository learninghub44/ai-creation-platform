/**
 * Single entry point for all model calls.
 *
 * Preferred path: OmniRoute (self-hosted or Railway-deployed), which gives us
 * multi-provider fallback, quota/cost tracking, and token compression for free.
 * Configure OMNIROUTE_BASE_URL + OMNIROUTE_API_KEY to use it.
 *
 * Fallback path: direct Groq API (per default stack) if OmniRoute isn't configured
 * yet - so local dev works day one without standing up OmniRoute first.
 *
 * Every builder module should import from here, never call a provider directly.
 */

const OMNIROUTE_BASE_URL = process.env.OMNIROUTE_BASE_URL; // e.g. https://your-omniroute.up.railway.app
const OMNIROUTE_API_KEY = process.env.OMNIROUTE_API_KEY;
const GROQ_API_KEY = process.env.GROQ_API_KEY;
const GROQ_BASE_URL = "https://api.groq.com/openai/v1";

export type TaskType =
  | "plan"
  | "generate_code"
  | "generate_content"
  | "generate_document"
  | "generate_image_prompt";

export interface ModelCallResult {
  content: string;
  model: string;
  promptTokens: number;
  outputTokens: number;
  routedVia: "omniroute" | "groq_direct";
}

interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

// Map task types to sensible default models. OmniRoute's combo/routing engine
// will actually pick the live provider; this is just the "requested" model hint.
const DEFAULT_MODEL_BY_TASK: Record<TaskType, string> = {
  plan: "llama-3.3-70b-versatile",
  generate_code: "llama-3.3-70b-versatile",
  generate_content: "llama-3.1-8b-instant",
  generate_document: "llama-3.1-8b-instant",
  generate_image_prompt: "llama-3.1-8b-instant",
};

export async function callModel(
  taskType: TaskType,
  messages: ChatMessage[],
  opts: { temperature?: number; maxTokens?: number } = {}
): Promise<ModelCallResult> {
  const model = DEFAULT_MODEL_BY_TASK[taskType];
  const useOmniRoute = Boolean(OMNIROUTE_BASE_URL && OMNIROUTE_API_KEY);

  const baseUrl = useOmniRoute ? OMNIROUTE_BASE_URL : GROQ_BASE_URL;
  const apiKey = useOmniRoute ? OMNIROUTE_API_KEY : GROQ_API_KEY;

  if (!apiKey) {
    throw new Error(
      "No model provider configured. Set OMNIROUTE_BASE_URL + OMNIROUTE_API_KEY, or GROQ_API_KEY for direct fallback."
    );
  }

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: opts.temperature ?? 0.4,
      max_tokens: opts.maxTokens ?? 2000,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Model call failed (${res.status}): ${errText}`);
  }

  const data = await res.json();
  const choice = data.choices?.[0];

  return {
    content: choice?.message?.content ?? "",
    model: data.model ?? model,
    promptTokens: data.usage?.prompt_tokens ?? 0,
    outputTokens: data.usage?.completion_tokens ?? 0,
    routedVia: useOmniRoute ? "omniroute" : "groq_direct",
  };
}
