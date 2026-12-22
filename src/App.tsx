import { Room } from "./components/Room";
import { useEffect } from "react";
import { startGameLoop } from "./engine/gameLoop";
import { startEventManager } from "./ai/eventManager";
import { store, send, useGame, preview } from "./components/session";
import { tone, useRain } from "./components/audio";
import { StartScreen } from "./screens/StartScreen";
import { GameScreen } from "./screens/GameScreen";
import { ResultsScreen } from "./screens/ResultsScreen";

export default function App() {
  const phase = useGame((g) => g.phase);
  useRain(phase === "running");
  const active = phase === "running" || phase === "paused";
  useEffect(() => {
    if (!active) return;
    const read = () => store.getState().game;
    const hide = () => {
      if (document.hidden && read().phase === "running")
        send({ type: "PAUSE_GAME" });
    };
    document.addEventListener("visibilitychange", hide);
    hide();
    const stop = startGameLoop((a) => {
      if (read().phase === "running") send(a);
    });
    const cancel = preview
      ? undefined
      : startEventManager(read, (a) => {
          if (read().phase === "running") send(a);
        });
    const unsubscribe = store.subscribe(({ game: g }, { game: p }) => {
      if (g.phase === "lost") tone(120);
      else if (
        g.stats.completedTasks > p.stats.completedTasks ||
        g.phase === "won"
      )
        tone(1046);
      else if (
        g.phase === "running" &&
        g.resources.ramUsed < p.resources.ramUsed
      )
        tone(988);
      else if (g.resources.ramUsed > 85 && p.resources.ramUsed <= 85) tone(155);
      else if (g.resources.ramUsed >= 70 && p.resources.ramUsed < 70) tone(196);
      else if (g.switchCooldownMs > p.switchCooldownMs) tone(370);
      else if (g.activeTaskId && g.activeTaskId !== p.activeTaskId) tone(622);
      else if (
        p.switchCooldownMs &&
        !g.switchCooldownMs &&
        g.phase === "running"
      )
        tone(784);
      else if (
        g.notifications.some((n) => !p.notifications.some((m) => m.id === n.id))
      )
        tone(g.resources.ramUsed > 85 ? 1100 : 740);
    });
    return () => {
      unsubscribe();
      stop();
      cancel?.();
      document.removeEventListener("visibilitychange", hide);
    };
  }, [active]);
  return (
    <main>
      <Room />
      {phase === "idle" ? (
        <StartScreen />
      ) : active ? (
        <GameScreen />
      ) : (
        <ResultsScreen />
      )}
    </main>
  );
}
