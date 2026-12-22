import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AiUnavailableError,
  DEBRIEF_TIMEOUT_MS,
  EVENTS_TIMEOUT_MS,
  generateDebrief,
  generateEvents,
  requestProposals,
} from "../../src/ai/aiClient";
import { buildLocalDebrief } from "../../src/ai/debrief";
import { EventResponseSchema } from "../../src/shared/schemas";
import type { EventRequest } from "../../src/shared/types";
import { extractTelemetry } from "../../src/ai/telemetry";
import { createInitialState } from "../../src/engine/initialState";
import { statsWith } from "./helpers";

const request: EventRequest = {
  ...extractTelemetry(createInitialState()),
  count: 3,
  recentEvents: ["Old news"],
  targetCategories: ["career", "career", "social"],
};
const event = (title: string, category = "career", extra = {}) => ({
  id: "same-id",
  category,
  title,
  message: "Fictional message.",
  urgency: "low",
  isImportant: true,
  ...extra,
});
const fetchMock = vi.fn<typeof fetch>();
const reply = (body: unknown, status = 200) =>
  fetchMock.mockResolvedValue(Response.json(body, { status }));
/** Never answers, but honours cancellation as the real fetch does. */
const hang = () =>
  fetchMock.mockImplementation(
    (_, init) =>
      new Promise((_resolve, reject) =>
        init!.signal!.addEventListener("abort", () =>
          reject(init!.signal!.reason),
        ),
      ),
  );

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const expectComplete = (events: Awaited<ReturnType<typeof generateEvents>>) => {
  EventResponseSchema.parse({ events });
  expect(events.map((e) => e.category)).toEqual(request.targetCategories);
  expect(new Set(events.map((e) => e.id)).size).toBe(3);
  expect(new Set(events.map((e) => e.title)).size).toBe(3);
  expect(events.some((e) => e.isImportant)).toBe(false);
};

describe("generateEvents", () => {
  it("replaces IDs, overrides importance and fills missing entries", async () => {
    reply({ events: [event("Fresh offer")] });
    const events = await generateEvents(request);
    expectComplete(events);
    expect(events[0].title).toBe("Fresh offer");
    expect(events[0].id).not.toBe("same-id");
  });
  it("drops duplicate, unsafe, unrequested and malformed entries", async () => {
    reply({
      events: [
        event("Old news!"),
        event("Click https://evil.example"),
        event("Movie night", "entertainment"),
        event("Bad urgency", "career", { urgency: "extreme" }),
        event("<b>Bold</b>"),
        event("Good one"),
        event("GOOD ONE"),
      ],
    });
    const proposals = await requestProposals(request);
    expect(proposals.map((p) => p.title)).toEqual(["Good one"]);
  });
  it.each([
    ["not configured", () => reply({ error: "not_configured" }, 503)],
    ["rate limited", () => reply({}, 429)],
    ["provider failure", () => reply({}, 502)],
    ["wrong shape", () => reply({ nope: true })],
    [
      "HTML",
      () => fetchMock.mockResolvedValue(new Response("<!doctype html>")),
    ],
    ["offline", () => fetchMock.mockRejectedValue(new TypeError("offline"))],
  ])("falls back when the backend is %s", async (_, arrange) => {
    arrange();
    expectComplete(await generateEvents(request));
  });
  it("falls back after the timeout", async () => {
    vi.useFakeTimers();
    hang();
    const result = generateEvents(request);
    await vi.advanceTimersByTimeAsync(EVENTS_TIMEOUT_MS);
    expectComplete(await result);
  });
  it("rejects when the caller cancels", async () => {
    hang();
    const controller = new AbortController();
    const result = generateEvents(request, controller.signal);
    controller.abort();
    await expect(result).rejects.toThrow();
  });
  it("tells a missing backend apart from a temporary failure", async () => {
    reply({}, 404);
    await expect(requestProposals(request)).rejects.toThrow(AiUnavailableError);
    reply({}, 502);
    await expect(requestProposals(request)).rejects.not.toThrow(
      AiUnavailableError,
    );
  });
});

describe("generateDebrief", () => {
  const stats = statsWith({ completedTasks: 2 });
  it("returns a valid server debrief", async () => {
    const debrief = { summary: "Hi", observations: ["a"], strategies: ["b"] };
    reply(debrief);
    expect(await generateDebrief(stats)).toEqual(debrief);
  });
  it("computes one locally when the response is malformed", async () => {
    reply({ summary: 1 });
    expect(await generateDebrief(stats)).toEqual(buildLocalDebrief(stats));
  });
  it("answers before the results screen gives up at 8 seconds", async () => {
    expect(DEBRIEF_TIMEOUT_MS).toBeLessThan(8_000);
    vi.useFakeTimers();
    hang();
    const result = generateDebrief(stats);
    await vi.advanceTimersByTimeAsync(DEBRIEF_TIMEOUT_MS);
    expect(await result).toEqual(buildLocalDebrief(stats));
  });
});
