import { useEffect, useState } from "react";
import { generateDebrief } from "../ai/aiClient";
import type { Debrief } from "../shared/types";
import { useGame, send } from "../components/session";
import { Mascot } from "../components/Mascot";
import { distribution } from "../components/metrics";
import { DebriefSchema } from "../shared/schemas";
import { Sound } from "../components/audio";
import { elapsedTime, formatScore, percent } from "../components/format";
export function ResultsScreen() {
  const stats = useGame((g) => g.stats),
    score = useGame((g) => g.score),
    won = useGame((g) => g.phase === "won");
  const [report, set] = useState<Debrief>();
  useEffect(() => {
    let live = true;
    const fallback = {
      summary: `You switched tasks ${stats.contextSwitches} times and spent ${elapsedTime(stats.focusedTimeMs)} focused.`,
      observations: [],
      strategies: [
        stats.peakRamUsage > 70
          ? "Close suspended tasks to reduce memory pressure."
          : "Try DND during a long task.",
      ],
    };
    const timer = setTimeout(() => {
      if (live) set(fallback);
    }, 8000);

    generateDebrief(stats)
      .then((r) => {
        if (live) {
          const data = DebriefSchema.parse(r);
          set(
            data.observations.length || data.strategies.length
              ? data
              : fallback,
          );
        }
      })
      .catch(() => {
        if (live) set(fallback);
      })
      .finally(() => clearTimeout(timer));
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [stats]);
  const elapsed = useGame((g) => g.elapsedMs);
  const parts = distribution(stats, elapsed);
  const top = Math.max(...Object.values(stats.openedEvents));
  const leaders = Object.entries(stats.openedEvents)
    .filter(([, n]) => n === top)
    .map(([key]) => key);
  const diverted = stats.distractedTimeMs + stats.switchingTimeMs;
  const total = (counts: Record<string, number>) =>
    Object.values(counts).reduce((a, b) => a + b, 0);
  return (
    <section className={"results dialog " + (won ? "victory" : "crash")}>
      <Mascot />
      <small>BrainOS / Session report · Goal 4 of 6</small>
      <h3>{won ? "Session cleared" : "Session failed"}</h3>
      <div className="report-grid">
        {[
          [formatScore(score), "Final score"],
          [stats.completedTasks, "Completed"],
          [stats.failedTasks, "Failed"],
          [stats.contextSwitches, "Switches"],
          [percent(stats.peakRamUsage), "Peak RAM"],
        ].map(([n, label]) => (
          <div key={label}>
            <strong>{n}</strong>
            {label}
          </div>
        ))}
      </div>
      {parts.length ? (
        <>
          <div className="segments">
            {parts.map((p) => (
              <span
                key={p.label}
                style={{ background: p.color, width: p.percent + "%" }}
              />
            ))}
          </div>
          <div className="flex flex-wrap justify-between">
            {parts.map((p) => (
              <small key={p.label} style={{ color: p.color }}>
                {p.label}
                <br />
                {elapsedTime(p.ms)} · {percent(p.percent)}
              </small>
            ))}
          </div>
          <p>
            {elapsedTime(diverted)} spent on distractions and restoring context
            out of {elapsedTime(elapsed)} elapsed.
          </p>
        </>
      ) : (
        <p>Time totals overlap. Breakdown unavailable.</p>
      )}
      <p>
        Alerts　{total(stats.shownEvents)} shown · {total(stats.openedEvents)}{" "}
        opened · {total(stats.ignoredEvents)} ignored
      </p>
      <b>Notification activity</b>
      <p>
        {top
          ? "Most opened · " +
            leaders.join(", ") +
            " (" +
            top +
            (leaders.length > 1 ? " each)" : ")")
          : "No notifications opened."}{" "}
        {/* Adaptive AI unavailable. */}
      </p>
      <b>Session debrief · Local</b>
      <p aria-live="polite">{report?.summary ?? "Reading session log…"}</p>
      {report &&
        [...report.observations, ...report.strategies].map((s, i) => (
          <p key={i}>{s}</p>
        ))}
      <button
        className="primary"
        onClick={() => {
          send({ type: "RESET_GAME" });
          send({ type: "START_GAME" });
        }}
      >
        ↻ Restart
      </button>{" "}
      <Sound />
    </section>
  );
}
