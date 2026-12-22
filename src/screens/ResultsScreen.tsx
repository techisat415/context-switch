import { useEffect, useState } from "react";
import { generateDebrief } from "../ai/aiClient";
import {
  buildLocalDebrief,
  mostOpened,
  buildObservations,
} from "../ai/debrief";
import { getAdaptationHistory } from "../ai/adaptationLog";
import { ADVERSARIAL_CATEGORIES } from "../ai/profiler";
import type { Debrief, GameStats } from "../shared/types";
import { useGame, send } from "../components/session";
import { Mascot } from "../components/Mascot";
import { Sprite } from "../components/Icons";
import { app } from "../engine/taskPool";
import { distribution } from "../components/metrics";
import { Sound } from "../components/audio";
import { elapsedTime, formatScore, percent } from "../components/format";
import { lossReason, requiredTasks } from "../components/outcome";

function duration(ms: number) {
  const seconds = Math.floor(ms / 1000);
  const fraction = ms % 1000;
  if (seconds < 60) return (ms / 1000).toFixed(1) + "s";
  return elapsedTime(seconds * 1000) + (fraction ? "." + fraction / 100 : "");
}
const total = (counts: Record<string, number>) =>
  Object.values(counts).reduce((a, b) => a + b, 0);

function Director({ stats }: { stats: GameStats }) {
  const history = getAdaptationHistory();
  const delivered = history.filter((r) => r.delivered);
  const generated = delivered.filter((r) => r.source === "generated").length;
  const leaders = mostOpened(stats);
  const targets = history.filter((r) => r.reason !== "policy");
  const explored = [
    ...new Set(
      targets.filter((r) => r.reason !== "exploit").map((r) => r.category),
    ),
  ];
  const favored = targets.filter((r) => r.reason === "exploit");
  const last = targets[targets.length - 1];
  return (
    <section className="report-block">
      <h4>Notification director</h4>
      <p>
        {total(stats.shownEvents)} delivered · {total(stats.openedEvents)}{" "}
        opened · {total(stats.ignoredEvents)} ignored
      </p>
      {leaders.length > 0 && (
        <p>
          Most opened · {leaders.join(", ")} ({stats.openedEvents[leaders[0]]}
          {leaders.length > 1 ? " each" : ""})
        </p>
      )}
      {delivered.length > 0 && (
        <p>
          Wording · {delivered.length - generated} local · {generated}{" "}
          LLM-generated
        </p>
      )}
      {delivered.length < 4 ||
      !favored.length ||
      total(stats.openedEvents) < 2 ? (
        <p>Not enough interaction data to determine distraction preferences.</p>
      ) : null}
      {targets.length > 0 && (
        <>
          <b>Local targeting decisions</b>
          <p>Explored · {explored.join(", ") || "None"}</p>
          {favored.length > 0 && (
            <>
              <small>Favored over time · includes filtered attempts</small>
              <div className="target-log">
                {favored.map((r) => (
                  <span key={r.atMs}>
                    {elapsedTime(r.atMs)} {r.category}
                    {!r.delivered ? " (filtered)" : ""}
                  </span>
                ))}
              </div>
            </>
          )}
          {targets.length >= 4 && (
            <>
              <small>
                Estimated open rates at {elapsedTime(last.atMs)} · before
                selection
              </small>
              <div className="target-log">
                {ADVERSARIAL_CATEGORIES.map((c) => (
                  <span key={c}>
                    {c} {percent(last.susceptibility[c] * 100)}
                  </span>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}
function Review({ stats }: { stats: GameStats }) {
  const [report, set] = useState<Debrief>();
  useEffect(() => {
    let live = true;
    // The client bounds the request and builds a local report on failure.
    Promise.resolve()
      .then(() => (live ? generateDebrief(stats) : undefined))
      .then((r) => {
        if (live && r) set(r);
      })
      .catch(() => {
        if (live) set(buildLocalDebrief(stats));
      });
    return () => {
      live = false;
    };
  }, [stats]);
  // The client builds notification observations first and time comparisons last.
  // Omit the notification recap already shown in the director panel.
  const duplicates = new Set(buildObservations(stats).slice(0, -2));
  const observations = report?.observations.filter((s) => !duplicates.has(s));
  return (
    <section className="report-block" aria-live="polite">
      <h4>Session summary</h4>
      {report ? (
        <>
          <p>{report.summary}</p>
          <div className="review-columns">
            <div>
              <b>Key observations</b>
              <ul>
                {observations?.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </div>
            <div>
              <b>Recommended strategies</b>
              <ul>
                {report.strategies.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </div>
          </div>
        </>
      ) : (
        <p>Reading session log…</p>
      )}
    </section>
  );
}
export function ResultsScreen() {
  const g = useGame((g) => g);
  const { stats, tasks, elapsedMs, resources } = g;
  const won = g.phase === "won";
  const parts = distribution(stats, elapsedMs);
  const unfinished = tasks.length - stats.completedTasks - stats.failedTasks;
  return (
    <section className={"results dialog " + (won ? "victory" : "crash")}>
      <Mascot />
      <small>
        BrainOS / Session report · Goal {requiredTasks(tasks.length)} of{" "}
        {tasks.length}
      </small>
      <h3>{won ? "Session cleared" : "Session failed"}</h3>
      <p>
        {lossReason(g) ??
          (stats.completedTasks === tasks.length
            ? "All tasks completed."
            : "You met the completion goal and kept the system running.")}
      </p>
      <div className="report-grid">
        {[
          [formatScore(g.score), "Final score", "★"],
          [stats.completedTasks + " / " + tasks.length, "Completed", "✓"],
          [stats.failedTasks, "Failed", "×"],
          [unfinished, "Unfinished", "○"],
          [stats.contextSwitches, "Switches", "⇄"],
          [percent(stats.peakRamUsage), "Peak RAM", "▥"],
          [percent(resources.energy), "Final energy", "ϟ"],
          [duration(elapsedMs), "Elapsed", "◷"],
        ].map(([n, label, icon]) => (
          <div key={label}>
            <span aria-hidden="true">{icon}</span>
            <strong>{n}</strong>
            {label}
          </div>
        ))}
      </div>
      <section className="report-block">
        <h4>Attention breakdown</h4>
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
            <div className="flex flex-wrap justify-between gap-2">
              {parts.map((p) => (
                <small key={p.label} style={{ color: p.color }}>
                  {p.label}
                  <br />
                  {duration(p.ms)} · {percent(p.percent)}
                </small>
              ))}
            </div>
          </>
        ) : (
          <p>Time totals overlap. Breakdown unavailable.</p>
        )}
      </section>
      <section className="report-block">
        <h4>Task summary</h4>
        {tasks.map((t) => (
          <div className="task-line" key={t.id}>
            <Sprite name={app(t)} />
            <span>{t.title}</span>
            <span
              className={
                t.status === "completed"
                  ? "healthy"
                  : t.status === "failed"
                    ? "bad"
                    : ""
              }
            >
              {t.status === "completed"
                ? "Completed"
                : t.status === "failed"
                  ? "Failed"
                  : "Unfinished"}
            </span>
            <span>{percent(t.progress)}</span>
          </div>
        ))}
      </section>
      <Director stats={stats} />
      <Review stats={stats} />
      <div className="report-actions">
        <button
          className="primary"
          onClick={() => {
            send({ type: "RESET_GAME" });
            send({ type: "START_GAME" });
          }}
        >
          ↻ Restart
        </button>
        <button onClick={() => send({ type: "RESET_GAME" })}>
          Return to Menu
        </button>
        <Sound />
      </div>
    </section>
  );
}
