# BrainOS architecture

This modular monolith keeps authoritative game state in Zustand. React reads game and calls dispatch. The pure gameReducer returns the next state. Keep timers, random values and network calls outside the reducer.

The game loop emits fixed 100 ms ticks and returns a cleanup function. The target round lasts 240,000 ms. One task can occupy the foreground. Switching costs 1,500 ms and suspended tasks retain RAM. Only mini-game results earn progress. Breaks restore energy while deadlines continue.

The event manager asynchronously requests proposals from the AI client and dispatches RECEIVE_EVENT. Only the engine may apply resource changes. Use local notifications when the provider is unavailable. Keep provider credentials inside Vercel Functions under api/.

The Zustand store selects one task per installed app from the 20 templates in src/engine/taskPool.ts on an idle START_GAME. It passes those six copies into the deterministic reducer and remembers the last lineup to avoid identical replays. For deterministic simulations, supply the initial tasks explicitly. The engine handles gameplay and event responses. Each of five difficulty levels lasts one fifth of GAME_DURATION_MS (48 seconds). Deadlines run from 80–100 seconds for mail through 220–240 seconds for groceries. Work units scale by efficiency, so each additional attempt can consume energy.

## Ownership

- Mate 1 (`feat/engine`) owns src/engine/, src/store/ and tests/engine/.
- Mate 2 (`feat/ui`) owns src/components/, src/screens/, src/assets/, src/App.tsx and src/index.css.
- Mate 3 (`feat/ai`) owns src/ai/, api/, tests/ai/ and deployment configuration.

Everyone owns src/shared/. Discuss public contract changes with the team before editing. Update types, schemas, fixtures, consumers and tests together.

## Reactive desktop

App starts the clock and event manager while running. Pause stops the frame clock and freezes game time. The same director skips paused polls and retains its history. Terminal transitions and quitting dispose of both timers and invalidate late callbacks. Hidden tabs pause until manual resume. Development and production both use the same game store.

Desktop shortcuts, the process strip and Task Manager share one task selection flow. It previews incremental RAM and asks before a critical allocation. The RAM inspector reconciles loaded tasks with reported usage. Window movement and stacking stay local. Suspension and closure dispatch engine actions. The mascot, warning colors, recovery effects and context loader observe state transitions. Animation never gates engine time.

TaskWindow mounts a fresh recall, ordering or timing round for the active task. Blocking states unmount input. A completed round emits one normalized result. Session-scoped shuffled bags in challenges.ts hold sentence, target, signal and recall draws across remounts. Only an idle-to-running transition clears the bags. Sentence tiers contain whole prompts with unique tile indices. No activity needs a network call. NotificationCenter skins plain text by category and keeps deferred events in a local tray. An opened app appears only during the engine distraction interval.

## Reporting and adaptation

Results render counters and exclusive elapsed-time segments immediately. Opening frequencies describe player actions. They cannot establish that notification targeting changed. Generated debrief text loads separately with a local fallback. The timeline reads getAdaptationHistory() and separates exploration, exploitation and scheduled notices. Only delivered records count toward local and generated wording totals. See docs/prompts for owner-specific acceptance criteria.
