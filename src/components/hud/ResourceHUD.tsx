import { useGame, time } from "../session";
export function ResourceHUD({ inspect }: { inspect: () => void }) {
  const r = useGame((g) => g.resources),
    clock = useGame((g) => time(g.durationMs - g.elapsedMs)),
    score = useGame((g) => g.score);
  return (
    <header>
      <b>▦ BrainOS</b>
      {(
        [
          ["Energy", r.energy, "Work drains energy. Take a break before zero."],
          ["RAM", r.ramUsed, "Inspect working memory"],
          ["Focus", r.focus, "High focus makes work more efficient."],
        ] as const
      ).map(([name, value, hint]) => (
        <button
          type="button"
          onClick={name === "RAM" ? inspect : undefined}
          key={name}
          tabIndex={0}
          data-hint={hint}
          className={
            "meter " +
            (name === "RAM" && value > 85
              ? "bad"
              : (name === "RAM" ? value >= 70 : value < 25)
                ? "warn"
                : "healthy")
          }
        >
          {name === "RAM" ? "▥" : name === "Energy" ? "ϟ" : "◎"} {name}{" "}
          {Math.round(value)}%
          <i>
            <em style={{ width: value + "%" }} />
          </i>
        </button>
      ))}
      <span>★ {score} pts</span>
      <b>◷ {clock}</b>
    </header>
  );
}
