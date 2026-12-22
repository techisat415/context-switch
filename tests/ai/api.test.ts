import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as postEvents } from "../../api/events";
import { POST as postDebrief } from "../../api/debrief";
import { isRateLimited } from "../../api/_lib/http";
import { buildLocalDebrief } from "../../src/ai/debrief";
import { DebriefSchema, EventResponseSchema } from "../../src/shared/schemas";
import { extractTelemetry } from "../../src/ai/telemetry";
import { createInitialState } from "../../src/engine/initialState";
import { statsWith } from "./helpers";

const body = {
  ...extractTelemetry(createInitialState()),
  count: 2,
  recentEvents: ["Old news"],
  targetCategories: ["career", "social"],
};
let client = 0;
const post = (payload: unknown, headers: Record<string, string> = {}) =>
  new Request("https://game.test/api", {
    method: "POST",
    headers: { "x-forwarded-for": `client-${client}`, ...headers },
    body: typeof payload === "string" ? payload : JSON.stringify(payload),
  });

const provider = vi.fn<typeof fetch>();
const complete = (content: unknown) =>
  Response.json({
    choices: [
      {
        message: {
          content:
            typeof content === "string" ? content : JSON.stringify(content),
        },
      },
    ],
  });
const item = (category: string, title: string) => ({
  category,
  title,
  message: "Fictional.",
  urgency: "high",
  isImportant: true,
});

beforeEach(() => {
  client++;
  provider.mockReset();
  vi.stubGlobal("fetch", provider);
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.stubEnv("LLM_PROVIDER", "gemini");
  vi.stubEnv("LLM_BASE_URL", "");
  vi.stubEnv("LLM_MODEL", "test-model");
  vi.stubEnv("LLM_API_KEY", "placeholder");
  vi.stubEnv("LLM_REASONING_EFFORT", "");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("POST /api/events", () => {
  it("returns validated events with server IDs and policy importance", async () => {
    provider.mockResolvedValue(
      complete({
        events: [
          item("social", "Hey"),
          item("career", "Role"),
          item("career", "Extra"),
        ],
      }),
    );
    const response = await postEvents(post(body));
    expect(response.status).toBe(200);
    const { events } = EventResponseSchema.parse(await response.json());
    expect(events.map((e) => e.title)).toEqual(["Hey", "Role"]);
    expect(events.some((e) => e.isImportant)).toBe(false);
    expect(new Set(events.map((e) => e.id)).size).toBe(2);
    const [url, init] = provider.mock.calls[0];
    expect(url).toBe(
      "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
    );
    const sent = JSON.parse(String(init!.body));
    expect(sent.model).toBe("test-model");
    expect(sent).not.toHaveProperty("reasoning_effort");
    expect(sent.messages[0].content).not.toContain("Old news");
  });
  it("retries in plain JSON mode when schemas are unsupported", async () => {
    provider
      .mockResolvedValueOnce(new Response("", { status: 400 }))
      .mockResolvedValueOnce(
        complete(
          '```json\n{"events":[' +
            JSON.stringify(item("career", "Role")) +
            "]}\n```",
        ),
      );
    expect((await postEvents(post(body))).status).toBe(200);
    expect(provider).toHaveBeenCalledTimes(2);
  });
  it.each([
    ["an error", () => new Response("secret detail", { status: 500 })],
    ["prose", () => complete("Sure! Here you go")],
    [
      "unusable events",
      () => complete({ events: [item("career", "Old news")] }),
    ],
  ])(
    "returns 502 without details when the provider sends %s",
    async (_, make) => {
      provider.mockResolvedValue(make());
      const response = await postEvents(post(body));
      expect(response.status).toBe(502);
      expect(await response.json()).toEqual({ error: "provider_failed" });
    },
  );
  it("reports 503 without calling out when unconfigured", async () => {
    vi.stubEnv("LLM_API_KEY", "");
    expect((await postEvents(post(body))).status).toBe(503);
    vi.stubEnv("LLM_API_KEY", "placeholder");
    vi.stubEnv("LLM_PROVIDER", "local");
    expect((await postEvents(post(body))).status).toBe(503);
    expect(provider).not.toHaveBeenCalled();
  });
  it.each([
    ["invalid JSON", "{", 400],
    ["an empty body", "", 400],
    [
      "too many events",
      { ...body, count: 7, targetCategories: Array(7).fill("social") },
      400,
    ],
    ["a count mismatch", { ...body, count: 1 }, 400],
    [
      "an unknown category",
      { ...body, targetCategories: ["career", "spam"] },
      400,
    ],
    [
      "out-of-range energy",
      { ...body, context: { ...body.context, energy: 101 } },
      400,
    ],
    ["a long string", { ...body, recentEvents: ["x".repeat(500)] }, 400],
    ["an oversized body", "x".repeat(9_000), 413],
  ])("rejects %s", async (_, payload, status) => {
    expect((await postEvents(post(payload))).status).toBe(status);
    expect(provider).not.toHaveBeenCalled();
  });
  it("accepts same-origin and rejects cross-origin browsers", async () => {
    provider.mockResolvedValue(complete({ events: [item("career", "Role")] }));
    const from = (origin: string) =>
      postEvents(post(body, { origin })).then((r) => r.status);
    expect(await from("https://game.test")).toBe(200);
    expect(await from("https://other.test")).toBe(403);
    expect(await from("null")).toBe(403);
  });
});

it("limits bursts per client and recovers after the window", () => {
  const request = post(body, { "x-forwarded-for": "burst" });
  const results = Array.from({ length: 41 }, () => isRateLimited(request, 0));
  expect(results.filter(Boolean)).toHaveLength(1);
  expect(isRateLimited(post(body), 0)).toBe(false);
  expect(isRateLimited(request, 60_000)).toBe(false);
});

describe("POST /api/debrief", () => {
  const stats = statsWith({ completedTasks: 3, contextSwitches: 5 });
  const read = async (payload: unknown = { stats }) =>
    DebriefSchema.parse(await (await postDebrief(post(payload))).json());

  it("returns grounded model prose", async () => {
    provider.mockResolvedValue(
      complete({ summary: "You finished 3 tasks.", strategies: ["Use DND."] }),
    );
    expect((await read()).summary).toBe("You finished 3 tasks.");
  });
  it("uses the computed debrief when ungrounded, failing or unconfigured", async () => {
    provider.mockResolvedValue(
      complete({ summary: "You finished 99 tasks.", strategies: ["Use DND."] }),
    );
    expect(await read()).toEqual(buildLocalDebrief(stats));
    provider.mockRejectedValue(new Error("down"));
    expect(await read()).toEqual(buildLocalDebrief(stats));
    vi.stubEnv("LLM_API_KEY", "");
    expect(await read()).toEqual(buildLocalDebrief(stats));
  });
  it("rejects malformed statistics", async () =>
    expect((await postDebrief(post({ stats: {} }))).status).toBe(400));
});
