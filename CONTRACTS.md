# Public contracts

Use src/shared/types.ts and actions.ts for TypeScript contracts, schemas.ts for runtime validation, constants.ts for timing and limits, and fixtures.ts for sample data.

All times are milliseconds. Energy, RAM, focus and progress range from 0 to 100. MiniGameProps.onResult reports accuracy from 0 to 1. Dispatch WORK_RESULT with the corresponding task ID.

- useGameStore exposes game and dispatch. createInitialState() returns fresh state. gameReducer(state, action) returns GameState.
- startGameLoop(dispatch) and startEventManager(getState, dispatch) return cleanup functions. The manager is currently a stub.
- generateEvents(request, signal?) resolves to GameEvent[]. The API envelope is EventResponse. generateDebrief(stats) resolves to Debrief. Wrap stats in DebriefRequest for transport.

## Ownership

- Mate 1 (`feat/engine`) owns src/engine/, src/store/ and tests/engine/.
- Mate 2 (`feat/ui`) owns src/components/, src/screens/, src/assets/, src/App.tsx and src/index.css.
- Mate 3 (`feat/ai`) owns src/ai/, api/, tests/ai/ and deployment configuration.

Everyone owns src/shared/. Discuss public contract changes with the team before editing. Update types, schemas, fixtures, consumers and tests together.
