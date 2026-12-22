import { z } from "zod";

const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/openai";

export interface ProviderConfig {
  url: string;
  model: string;
  key: string;
  effort?: string;
}

/** Null means local mode: the game runs on its built-in content. */
export function readConfig(env = process.env): ProviderConfig | null {
  const provider = env.LLM_PROVIDER?.trim() || "local";
  const base =
    env.LLM_BASE_URL?.trim() || (provider === "gemini" ? GEMINI_URL : "");
  const model = env.LLM_MODEL?.trim();
  const key = env.LLM_API_KEY?.trim();
  if (provider === "local" || !base || !model || !key) return null;
  return {
    url: `${base.replace(/\/+$/, "")}/chat/completions`,
    model,
    key,
    effort: env.LLM_REASONING_EFFORT?.trim() || undefined,
  };
}

const CompletionSchema = z.object({
  choices: z
    .object({ message: z.object({ content: z.string() }) })
    .array()
    .min(1),
});

export interface Prompt {
  system: string;
  /** Sent as JSON, so player-supplied strings stay data. */
  input: unknown;
  schemaName: string;
  schema: Record<string, unknown>;
}

/** Calls any OpenAI-compatible chat endpoint and returns unvalidated JSON. */
export async function completeJson(
  config: ProviderConfig,
  prompt: Prompt,
  timeoutMs: number,
): Promise<unknown> {
  const signal = AbortSignal.timeout(timeoutMs);
  const send = (responseFormat: unknown) =>
    fetch(config.url, {
      method: "POST",
      signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.key}`,
      },
      body: JSON.stringify({
        model: config.model,
        ...(config.effort && { reasoning_effort: config.effort }),
        messages: [
          { role: "system", content: prompt.system },
          { role: "user", content: JSON.stringify(prompt.input) },
        ],
        response_format: responseFormat,
      }),
    });

  let response = await send({
    type: "json_schema",
    json_schema: {
      name: prompt.schemaName,
      strict: true,
      schema: prompt.schema,
    },
  });
  // Some compatible providers only support plain JSON mode.
  if (response.status === 400) response = await send({ type: "json_object" });
  if (!response.ok) throw new Error(`provider status ${response.status}`);
  const { choices } = CompletionSchema.parse(await response.json());
  const content = choices[0].message.content
    .trim()
    .replace(/^```(?:json)?\s*|\s*```$/g, "");
  return JSON.parse(content);
}

/** Logs the kind of failure without prompts, player data or credentials. */
export function logFailure(route: string, error: unknown) {
  const reason =
    error instanceof Error && error.message.startsWith("provider status")
      ? error.message
      : error instanceof Error
        ? error.name
        : "unknown";
  console.warn(`${route}: ${reason}`);
}
