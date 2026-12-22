# BrainOS architecture

This modular monolith keeps authoritative game state in Zustand. React reads game and calls dispatch. The pure gameReducer returns the next state. Keep timers, random values and network calls outside the reducer.

The game loop emits fixed 100 ms ticks and returns a cleanup function. The target round lasts 180,000 ms. One task can occupy the foreground. Switching costs 1,500 ms and suspended tasks retain RAM. Only mini-game results earn progress. Breaks restore energy while deadlines continue.

The event manager will asynchronously request proposals from the AI client and dispatch RECEIVE_EVENT. Only the engine may apply resource changes. Use local notifications when the provider is unavailable. Keep provider credentials inside Vercel Functions under api/.

Currently only lifecycle transitions and event receipt are wired into the reducer. Tick processing, gameplay, event scheduling and remote generation remain open.

## Ownership

- Mate 1 (`feat/engine`) owns src/engine/, src/store/ and tests/engine/.
- Mate 2 (`feat/ui`) owns src/components/, src/screens/, src/assets/, src/App.tsx and src/index.css.
- Mate 3 (`feat/ai`) owns src/ai/, api/, tests/ai/ and deployment configuration.

Everyone owns src/shared/. Discuss public contract changes with the team before editing. Update types, schemas, fixtures, consumers and tests together.

## Reactive desktop

App owns one clock and one live event manager per run. Hidden tabs pause until manual resume. Leaving the run cleans up subscriptions, timers and requests. The default development storyboard exercises UI states while the reducer is incomplete. Use ?live to exercise the real integration and remove the preview default before release.

Desktop shortcuts, the process strip and Task Manager share one task selection flow. It previews incremental RAM and asks before a critical allocation. The RAM inspector reconciles loaded tasks with reported usage. Window movement and stacking stay local. Suspension and closure dispatch engine actions. The mascot, warning colors, recovery effects and context loader observe state transitions. Animation never gates engine time.

TaskWindow mounts a fresh recall, ordering or timing round for the active task. Blocking states unmount input. A completed round emits one normalized result. NotificationCenter skins plain text by category and keeps deferred events in a local tray. An opened app appears only during the engine distraction interval.

## Reporting and adaptation

Results render counters and exclusive elapsed-time segments immediately. Opening frequencies describe player actions. They cannot establish that notification targeting changed. Generated debrief text loads separately with a local fallback. A future adaptation timeline requires recorded decisions from Mate 3 and a coordinated contract update. See docs/prompts for owner-specific acceptance criteria.
