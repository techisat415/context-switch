import { useEffect, useState } from "react";
import { store, useGame, preview, send } from "../components/session";
import { Sound, tone, unlock } from "../components/audio";

export function Monitor() {
  const [happy, set] = useState(false);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const stop = store.subscribe(({ game: g }, { game: p }) => {
      if (g.stats.completedTasks > p.stats.completedTasks) {
        set(true);
        clearTimeout(timer);
        timer = setTimeout(() => set(false), 1400);
      }
    });
    return () => {
      stop();
      clearTimeout(timer);
    };
  }, []);
  const mood = useGame((g) =>
    g.phase === "won"
      ? "won"
      : g.phase === "lost"
        ? "off"
        : happy
          ? "happy"
          : g.resources.ramUsed > 85
            ? "panic"
            : g.distractionRemainingMs
              ? "surprise"
              : g.resources.energy < 25
                ? "tired"
                : g.resources.ramUsed >= 70
                  ? "worried"
                  : g.activeTaskId && !g.breakRemainingMs
                    ? "focus"
                    : "idle",
  );
  const faces = {
    idle: "●ᴗ●",
    focus: "•_•",
    surprise: "°O°",
    worried: "•︵•",
    tired: "–_–",
    panic: "×﹏×",
    happy: "^ᴗ^",
    won: "★ᴗ★",
    off: "——",
  };
  return (
    <svg
      aria-hidden="true"
      className={"monitor " + mood}
      viewBox="0 0 40 36"
      shapeRendering="crispEdges"
    >
      <path fill="#101126" d="M5 2h30v2h2v24H25v3h6v4H9v-4h6v-3H3V4h2z" />
      <path fill="#ada2fb" d="M5 5h30v21H5zM17 26h6v6h-6zM11 32h18v1H11z" />
      <path fill="#f7f2ff" d="M5 4h29v19H5z" />
      <path fill="#141633" d="M8 6h23v15H8z" />
      <text
        className="face"
        x="19.5"
        y="16"
        textAnchor="middle"
        fontSize="7"
        fontWeight="bold"
        fill="currentColor"
      >
        {faces[mood]}
      </text>
      <path fill="#64ffcf" d="M30 24h3v1h-3z" />
    </svg>
  );
}
export function StartScreen() {
  const [help, set] = useState(false);
  return (
    <section className="start">
      <header>
        <b>
          ▦ BrainOS　<span>v1.0</span>
        </b>
        <Sound />
      </header>
      <div className="hero">
        <Monitor />
        <h1>
          CONTEXT
          <br />
          <span>SWITCH</span>
        </h1>
        <p>Too many tasks. Too little RAM. One brain.</p>
        <button
          className="primary"
          onClick={() => {
            unlock();
            tone(523);
            send({ type: "START_GAME" });
          }}
        >
          ▶　Start game
        </button>
        <button onClick={() => set(true)}>How to play</button>
      </div>
      <footer>
        <span className="boot">▰▰▰　RAM ONLINE · SYSTEM READY</span>
        {preview ? "UI PREVIEW · SAMPLE DATA" : "180 SEC SESSION"}
      </footer>
      {help && (
        <div className="shade">
          <section className="dialog">
            <h3>How to play</h3>
            <p>
              Pick a task. Repeat tiles, rebuild phrases or hit the target to
              fill its progress bar before time runs out.
            </p>
            <p>
              Switching costs time and keeps tasks in RAM. Clear memory releases
              suspended tasks. Full RAM or zero energy ends the run.
            </p>
            <p>
              Breaks restore energy and focus. DND filters distractions. Open,
              dismiss or defer alerts to the tray.
            </p>
            <button autoFocus onClick={() => set(false)}>
              Got it
            </button>
          </section>
        </div>
      )}
    </section>
  );
}
