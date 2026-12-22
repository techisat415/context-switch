import { expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { useGameStore } from "../../src/store/gameStore";
import { ResultsScreen } from "../../src/screens/ResultsScreen";
import type { GameState } from "../../src/shared/types";
import { formatScore } from "../../src/components/format";

// Server rendering normally reads Zustand's pre-run snapshot. Read the real
// terminal snapshot instead, with no injected task progress or score.
vi.mock("../../src/components/session", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../src/components/session")>()),
  useGame: (select: (g: GameState) => unknown) =>
    select(useGameStore.getState().game),
}));

it.each([false, true])("renders a real terminal report (win = %s)", (win) => {
  const read = () => useGameStore.getState().game;
  const { dispatch } = useGameStore.getState();
  dispatch({ type: "RESET_GAME" });
  dispatch({ type: "START_GAME" });
  if (win)
    for (const task of read().tasks.slice(0, 4)) {
      dispatch({ type: "SELECT_TASK", taskId: task.id });
      for (let n = 0; n < 20 && read().activeTaskId; n++)
        dispatch({ type: "WORK_RESULT", taskId: task.id, accuracy: 1 });
      dispatch({ type: "TAKE_BREAK" });
      dispatch({ type: "TICK", deltaMs: 5000 });
    }
  dispatch({ type: "TICK", deltaMs: read().durationMs });
  expect(read().phase).toBe(win ? "won" : "lost");
  const report = renderToStaticMarkup(<ResultsScreen />);
  expect(report).toContain(win ? "Session cleared" : "Session failed");
  expect(report).toContain(
    "<strong>" + formatScore(read().score) + "</strong>Final score",
  );
  expect(report).toContain(
    "<strong>" + read().stats.completedTasks + "</strong>Completed",
  );
  expect(report).toContain(
    "<strong>" + read().stats.failedTasks + "</strong>Failed",
  );
});
