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
