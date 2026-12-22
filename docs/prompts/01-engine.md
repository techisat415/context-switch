# Mate 1 — Engine support for BrainOS

Work on feat/engine within engine, store and engine tests. Read AGENTS.md, ARCHITECTURE.md and CONTRACTS.md. Keep gameplay deterministic and dispatch-driven.

1. Provide varied task categories, stable IDs, rewards, deadlines and RAM costs. Coordinate a shared required-completion count or selector with UI before implementing the objective label. Keep victory and defeat decisions in the reducer.
2. Maintain one active task. Preserve progress on close. Charge RAM once per loaded task, retain it on suspend and release it on close, completion, failure or suspended-memory cleanup. Keep peak usage accurate. Exercise 70, 85, 86 and 100 RAM, zero energy and recovery.
3. Emit remaining switch, distraction and break durations on ticks. Respect the shared switch constant. Allow deadlines to advance during interruptions. Reject blocked or stale work and freeze paused and terminal state. Reset all counters and pending events on replay.
4. Support DND, unique event IDs and deferred responses. Agree with Mate 3 on exactly when a deferred ID can be reopened and how shown, opened and ignored counts are recorded.
5. Test exclusive time accounting, idle remainder, early finish, deadline boundaries, rapid switching, resuming loaded tasks, cleanup and restart. Run typecheck, tests and production build. Report any contract changes for team review.
