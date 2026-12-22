import { useEffect, useState } from "react";
import { store, useGame } from "./session";
import type { GameState } from "../shared/types";

function expression(g: GameState) {
  if (g.phase === "won") return "celebrating";
  if (g.phase === "lost") return "crashed";
  if (g.phase === "idle") return "greeting";
  if (g.breakRemainingMs) return "resting";
  if (g.switchCooldownMs) return "switching";
  if (g.distractionRemainingMs) return "distracted";
  if (g.resources.ramUsed > 85) return "overloaded";
  if (g.resources.energy < 25) return "exhausted";
  if (g.resources.ramUsed >= 70) return "worried";
  if (g.resources.focus < 25) return "distracted";
  return g.activeTaskId ? "focused" : "idle";
}
export function Mascot() {
  const current = useGame(expression);
  const [cheer, set] = useState(false);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const off = store.subscribe(({ game: g }, { game: p }) => {
      if (g.stats.completedTasks > p.stats.completedTasks) {
        clearTimeout(timer);
        set(true);
        timer = setTimeout(() => set(false), 1050);
      }
    });
    return () => {
      clearTimeout(timer);
      off();
    };
  }, []);
  const mood = cheer && current !== "crashed" ? "celebrating" : current;
  const sleepy = mood === "exhausted" || mood === "resting";
  const frown = mood === "overloaded" || mood === "worried";
  const mouth = frown
    ? "M21 33v-7h22v7h-4v-3H25v3z"
    : sleepy
      ? "M26 28h12v3H26z"
      : mood === "distracted"
        ? "M24 27h16v4H24z"
        : "M21 27h4v3h14v-3h4v7H21z";
  return (
    <svg
      className={"pip " + mood}
      role="img"
      aria-label={"Pip · " + mood}
      viewBox="0 0 64 57"
    >
      <g className="pip-body">
        <path fill="var(--lavender)" d="M26 43h12v10H26zM15 53h34v4H15z" />
        <rect width="64" height="45" rx="3.5" fill="var(--lavender)" />
        <rect x="5" y="6" width="54" height="33" rx=".7" fill="var(--screen)" />
        <path
          d="M52 42h5"
          stroke={mood === "crashed" ? "var(--border)" : "currentColor"}
          strokeWidth="1.3"
        />
        <g className="display" fill="currentColor">
          {mood === "switching" ? (
            [21, 30, 39].map((x, i) => (
              <rect
                key={x}
                x={x}
                y="21"
                width="4"
                height="4"
                style={{ animationDelay: i * 0.16 + "s" }}
              />
            ))
          ) : (
            <g key={mood} className="expression">
              <path
                className="eyes"
                d={
                  sleepy
                    ? "M14 19h10v3H14zm26 0h10v3H40z"
                    : mood === "celebrating"
                      ? "M14 22v-5h10v5h-3v-2h-4v2zm26 0v-5h10v5h-3v-2h-4v2z"
                      : "M17 16h4v8h-4zm26 0h4v8h-4z"
                }
              />
              <path d={mouth} />
            </g>
          )}
        </g>
      </g>
    </svg>
  );
}
