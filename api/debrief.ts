import {
  buildLocalDebrief,
  buildObservations,
  mergeDebrief,
} from "../src/ai/debrief.js";
import { BoundedDebriefRequestSchema } from "../src/ai/validation.js";
import { json, parseRequest } from "./_lib/http.js";
import { completeJson, logFailure, readConfig } from "./_lib/provider.js";

const PROVIDER_TIMEOUT_MS = 6_000;

const SYSTEM = `You write the end-of-session debrief for Context Switch, a game about managing attention. The user message is JSON containing facts measured during one game session.

Return only valid JSON: {"summary": string, "strategies": string[]}.

Rules:
- summary: one or two friendly, direct sentences addressed to "you", under 300 characters.
- strategies: two or three practical tips for the next session, each under 160 characters. Useful actions in the game are DND, taking a break, deferring alerts, closing suspended tasks and clearing memory.
- Use only the supplied facts. Write numbers as digits and use only numbers that appear in the facts.
- In the summary, name a notification category only if the facts call it most opened.
- Do not claim causes, trends, or changes in what the game targeted.
- Describe actions, never personality, health or psychology.
- Plain text only, without links or markup.`;

const DEBRIEF_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["summary", "strategies"],
  properties: {
    summary: { type: "string" },
    strategies: { type: "array", items: { type: "string" } },
  },
};

export async function POST(request: Request): Promise<Response> {
  const input = await parseRequest(request, BoundedDebriefRequestSchema);
  if (input instanceof Response) return input;
  const { stats } = input;
  const local = buildLocalDebrief(stats);
  const config = readConfig();
  if (!config) return json(local);
  try {
    const raw = await completeJson(
      config,
      {
        system: SYSTEM,
        input: { facts: [local.summary, ...buildObservations(stats)] },
        schemaName: "debrief",
        schema: DEBRIEF_JSON_SCHEMA,
      },
      PROVIDER_TIMEOUT_MS,
    );
    const debrief = mergeDebrief(raw, stats);
    if (!debrief) throw new Error("ungrounded debrief");
    return json(debrief);
  } catch (error) {
    logFailure("debrief", error);
    return json(local);
  }
}
