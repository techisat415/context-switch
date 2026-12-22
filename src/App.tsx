import { useGameStore } from "./store/gameStore";

export default function App() {
  const { game, dispatch } = useGameStore();
  const idle = game.phase === "idle";
  return (
    <main className="p-10 font-mono">
      <h1 className="text-xl font-bold">Context Switch · BrainOS</h1>
      <p className="my-4" aria-live="polite">
        Store phase: {game.phase}
      </p>
      <button
        className="rounded bg-slate-900 px-4 py-2 text-white"
        onClick={() => dispatch({ type: idle ? "START_GAME" : "RESET_GAME" })}
      >
        {idle ? "Start" : "Reset"}
      </button>
    </main>
  );
}
