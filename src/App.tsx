import { Room } from "./components/Room";
import { useEffect } from "react";
import { startRuntime } from "./components/runtime";
import { store, send, useGame } from "./components/session";
import { tone, useRain } from "./components/audio";
import { StartScreen } from "./screens/StartScreen";
import { GameScreen } from "./screens/GameScreen";
import { ResultsScreen } from "./screens/ResultsScreen";

export default function App() {
  const phase = useGame((g) => g.phase);
  useRain(phase === "running");
  const active = phase === "running" || phase === "paused";
  useEffect(() => {
    if (phase !== "running") return;
    const read = () => store.getState().game;
    const hide = () => {
      if (document.hidden && read().phase === "running")
        send({ type: "PAUSE_GAME" });
    };
    document.addEventListener("visibilitychange", hide);
    hide();
    const stop = startRuntime();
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

      document.removeEventListener("visibilitychange", hide);
    };
  }, [phase]);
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
