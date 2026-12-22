import {formatScore,percent} from "../format";
import { useEffect, useRef } from "react";
import { store } from "../session";
import { useGame, time } from "../session";
import { Glyph, Sprite } from "../Icons";
import { pressure } from "../metrics";
export function ResourceHUD({ inspect }: { inspect: () => void }) {
  const hud = useRef<HTMLElement>(null);
  useEffect(
    () =>
      store.subscribe(({ game: g }, { game: p }) => {
        if (
          !hud.current ||
          matchMedia("(prefers-reduced-motion: reduce)").matches
        )
          return;
        if (g.resources.focus > p.resources.focus)
          hud.current
            .querySelector(".focus")
            ?.animate(
              [
                { filter: "drop-shadow(0 0 6px var(--sage))" },
                { filter: "none" },
              ],
              500,
            );
        if (g.resources.ramUsed < p.resources.ramUsed)
          hud.current
            .querySelector(".ram")
            ?.animate([{ color: "var(--sage)" }, { color: "var(--hue)" }], 600);
      }),
    [],
  );
  const r = useGame((g) => g.resources),
    seconds = useGame((g) => Math.ceil((g.durationMs - g.elapsedMs) / 1000)),
    score = useGame((g) => g.score);
  return (
    <header ref={hud} className="hud">
      <strong>
        <Sprite name="BrainOS" />
        BrainOS
      </strong>
      {(
        [
          [
            "Energy",
            "energy",
            r.energy,
            "Take a break before energy reaches zero",
          ],
          ["RAM", "ram", r.ramUsed, "Inspect working memory"],
          ["Focus", "focus", r.focus, "High focus improves work efficiency"],
        ] as const
      ).map(([label, key, value, hint]) => {
        const Tag = key === "ram" ? "button" : "div";
        return (
          <Tag
            key={key}
            title={hint}
            className={
              "resource " +
              key +
              " " +
              (key === "ram"
                ? pressure(value)
                : value < 10
                  ? "critical"
                  : value < 25
                    ? "warning"
                    : "")
            }
            onClick={key === "ram" ? inspect : undefined}
          >
            <Glyph name={key} />
            <span>{label}</span>
            <strong>{percent(value)}</strong>
            <i>
              <em style={{ width: value + "%" }} />
            </i>
          </Tag>
        );
      })}
      <div className="score">
        <Glyph name="star" />
        {formatScore(score)}
      </div>
      <time className={seconds <= 30 ? "urgent" : ""}>
        <Glyph name="clock" />
        {time(seconds * 1000)}
      </time>
    </header>
  );
}
