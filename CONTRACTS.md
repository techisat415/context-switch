# Public contracts

Use src/shared/types.ts and actions.ts for TypeScript contracts, schemas.ts for runtime validation, constants.ts for timing and limits, and fixtures.ts for sample data.

All times are milliseconds. Energy, RAM, focus and progress range from 0 to 100. MiniGameProps.onResult reports accuracy from 0 to 1. Dispatch WORK_RESULT with the corresponding task ID.

- useGameStore exposes game and dispatch. createInitialState() returns fresh state. gameReducer(state, action) returns GameState.
- startGameLoop(dispatch) and startEventManager(getState, dispatch) return cleanup functions. Keep one manager per session across pauses. Read getAdaptationHistory() before the next manager starts.
- generateEvents(request, signal?) resolves to GameEvent[]. The API envelope is EventResponse. generateDebrief(stats) resolves to Debrief. Wrap stats in DebriefRequest for transport.

## Ownership

- Mate 1 (`feat/engine`) owns src/engine/, src/store/ and tests/engine/.
- Mate 2 (`feat/ui`) owns src/components/, src/screens/, src/assets/, src/App.tsx and src/index.css.
- Mate 3 (`feat/ai`) owns src/ai/, api/, tests/ai/ and deployment configuration.

Everyone owns src/shared/. Discuss public contract changes with the team before editing. Update types, schemas, fixtures, consumers and tests together.

## Integration expectations

- Deadlines are relative to session start. Display deadlineMs minus elapsedMs, clamped at zero. Only the engine determines failure, completion, rewards and win/loss. The six-task session requires four completions when time expires or all tasks settle. Completing all six wins immediately. The store draws a fresh lineup on start using stable IDs from the application registry. No new Task fields are required.
- Active and suspended tasks retain ramCost. Pending tasks add ramCost on selection. Suspended tasks resume without additional allocation. CLOSE_TASK releases memory and preserves progress. CLEAR_MEMORY releases suspended tasks. Report all allocations consistently in resources.ramUsed. No separate system allocation field exists.
- UI warning bands are [70,85] and (85,100]. Confirm additional allocations above 85 before SELECT_TASK. Explicitly warn that reaching 100 RAM ends the session. Terminal precedence is RAM overload, all tasks completed, zero energy, then the completion threshold at expiry or settlement.
- Display restoration using switchCooldownMs and SWITCH_COOLDOWN_MS. Accept WORK_RESULT only for the running active task outside restoration, breaks and distractions. UI invalidates interrupted rounds. The action has no round identifier.
- RESPOND_EVENT uses the original event ID. Deferring moves the event to the back of the queue for later opening or dismissal without another shown count. Local tray storage is presentation only. DND filtering and distractionRemainingMs belong to the engine. Never reveal isImportant in notification copy.
- Account for each elapsed millisecond once across focusedTimeMs, distractedTimeMs, switchingTimeMs and breakTimeMs. The remaining elapsed time represents idle time. Exclude paused time. Count event responses by category and define ignored versus deferred consistently.
- Debrief contains summary, observations and strategies. Aggregate openedEvents supports frequency rankings only. No targeting history is included in DebriefRequest or Debrief. Agree on schema, fixtures and tests before adding adaptation evidence.
