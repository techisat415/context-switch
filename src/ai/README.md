# Attention director

The antagonist learns which fictional notifications a player opens and sends more of that kind.

```text
GameState → telemetry → susceptibility → category → wording → RECEIVE_EVENT → engine
                        (deterministic)             (LLM or local)
```

- **Adaptation is local and explainable.** `(opened + 1) / (shown + 2)` estimates the open rate per category. After each category has appeared once, 80% of picks exploit the highest estimate and 20% explore another category. This is an online epsilon-greedy strategy, not trained reinforcement learning.
- **The model writes wording only.** The category is chosen at delivery time, so a prepared batch cannot delay adaptation. If no generated event matches the chosen category, the local catalogue supplies one.
- **The engine owns consequences.** The manager only dispatches `RECEIVE_EVENT`. Generated events always have `isImportant: false`. Every fourth notification follows the fixed schedule in `fallbackEvents.ts`, which is the only source of important notices and of system notices.

## Public API

| Function                                                     | Module             |
| ------------------------------------------------------------ | ------------------ |
| `startEventManager(getState, dispatch)` returns cleanup      | `eventManager.ts`  |
| `generateEvents(request, signal?)`, `generateDebrief(stats)` | `aiClient.ts`      |
| `extractTelemetry(state)`                                    | `telemetry.ts`     |
| `calculateSusceptibility(stats)`                             | `profiler.ts`      |
| `getAdaptationHistory()`                                     | `adaptationLog.ts` |

`getAdaptationHistory()` returns the decisions of the latest run: time, category, previous category, reason, wording source, whether the engine accepted it, and the estimates used. `AdaptationRecordSchema` validates each record. The results screen can use it for an adaptation timeline without a change to the shared contracts.

## Endpoints

| Route               | Success                                                                | Failure                                                         |
| ------------------- | ---------------------------------------------------------------------- | --------------------------------------------------------------- |
| `POST /api/events`  | `EventResponse`, possibly with fewer events than requested             | 400, 403, 413, 429, 502 (provider failed), 503 (not configured) |
| `POST /api/debrief` | `Debrief`, computed locally if the provider fails or is not configured | 400, 403, 413, 429                                              |

Debrief observations are always computed from `GameStats`. The model writes only the summary and strategies. They are discarded if they contain a number missing from the facts, a clinical term, or an unsupported category in the summary.

The rate limiter counts per serverless instance, so it is not a global quota. Set a spending limit with the provider.

## Running it

`npm run dev` serves the frontend only. The game then uses local events, and the browser console shows one failed `/api/events` request per run.

To run the functions as well, copy `.env.example` to `.env.local`, fill it in and run `npx vercel dev`.

To deploy, import the repository into one Vercel project and add the same variables under Settings → Environment Variables. `vercel.json` covers the rest. Without variables, the deployed game runs in local mode.

Files under `api/`, and the modules they import, use `.js` in runtime import paths. Vercel runs them as Node ES modules, which cannot resolve paths without an extension.

## Evidence

`npx vitest run tests/ai/adaptation.test.ts --silent=false` simulates two players over the same 40 seeds, without a language model. Share of the antagonist's picks per 240-second run:

| Player                     | social | entertainment | career  | academic |
| -------------------------- | ------ | ------------- | ------- | -------- |
| A opens only career        | 9%     | 9%            | **72%** | 10%      |
| B opens only entertainment | 9%     | **72%**       | 9%      | 10%      |
