import {formatScore,percent as formatPercent} from "../format";
import { useGame, send, time } from "../session";
import { Panel } from "./Panel";
import { Activity } from "../minigames/Activities";
import { SWITCH_COOLDOWN_MS } from "../../shared/constants";
import { projection, canWork } from "../metrics";
import type { GameEvent, Task } from "../../shared/types";
import { AppMessage } from "../notifications/NotificationCenter";
import { app } from "../../engine/taskPool";
import { Sprite, Glyph } from "../Icons";

import { Mascot } from "../Mascot";
export function TaskManager({
  select,
  hide,
}: {
  select: (t: Task) => void;
  hide: () => void;
}) {
  const ram = useGame((g) => g.resources.ramUsed);
  const tasks = useGame((g) => g.tasks),
    elapsed = useGame((g) => g.elapsedMs);
  return (
    <Panel
      title="Task Manager"
      icon={<Glyph name="tasks" />}
      controls={
        <button aria-label="Hide task manager" onClick={hide}>
          −
        </button>
      }
    >
      <div className="list">
        {[...tasks]
          .sort((a, b) => a.deadlineMs - b.deadlineMs)
          .map((t) => {
            const { extra, total, confirm } = projection(t, ram);
            const id = t.id,
              active = t.status === "active",
              loaded = active || t.status === "suspended";
            return (
              <article key={id} className={t.status}>
                <button
                  className="selectTask"
                  disabled={
                    active || t.status === "failed" || t.status === "completed"
                  }
                  onClick={() => select(t)}
                >
                  <Sprite name={app(t)} />
                  <strong>
                    {t.status === "completed"
                      ? "✓"
                      : t.status === "failed"
                        ? "×"
                        : ""}{" "}
                    {t.title}
                  </strong>
                  <span
                    className={
                      t.deadlineMs - elapsed < 30000 &&
                      !["completed", "failed"].includes(t.status)
                        ? t.deadlineMs - elapsed < 15000
                          ? "bad"
                          : "warn"
                        : ""
                    }
                  >
                    {["completed", "failed"].includes(t.status)
                      ? "—"
                      : (t.deadlineMs - elapsed < 15000 ? "! " : "") +
                        time(t.deadlineMs - elapsed)}
                  </span>
                  <small>
                    {t.status} · {t.ramCost} RAM · +{formatScore(t.reward)} XP
                  </small>
                  <small>{formatPercent(t.progress)}</small>
                  {extra > 0 && (
                    <small className={"projection " + (confirm ? "bad" : "")}>
                      RAM {formatPercent(ram)} + {extra} → {formatPercent(total)}
                    </small>
                  )}
                  <progress max="100" value={t.progress} />
                </button>
                {loaded && (
                  <div className="actions">
                    {active && (
                      <button
                        onClick={() =>
                          send({ type: "SUSPEND_TASK", taskId: id })
                        }
                      >
                        Suspend
                      </button>
                    )}
                    <button
                      onClick={() => send({ type: "CLOSE_TASK", taskId: id })}
                    >
                      Close
                    </button>
                  </div>
                )}
              </article>
            );
          })}
      </div>
    </Panel>
  );
}
export function TaskWindow({ opened }: { opened?: GameEvent }) {
  const task = useGame((g) =>
    g.tasks.find((t) => t.id === g.activeTaskId && t.status === "active"),
  );
  const level = useGame((g) => g.difficulty);
  const cooldown = useGame((g) => g.switchCooldownMs),
    rest = useGame((g) => g.breakRemainingMs),
    distraction = useGame((g) => g.distractionRemainingMs);
  const ready = useGame((g) => !!task && canWork(g, task.id));
  const percent = Math.max(
    0,
    Math.round(100 * (1 - cooldown / SWITCH_COOLDOWN_MS)),
  );
  const frequent = useGame(
    (g) =>
      g.stats.contextSwitches >= 3 &&
      g.stats.contextSwitches * 10000 > g.elapsedMs,
  );
  return (
    <Panel
      title={task?.title ?? "Workspace"}
      icon={<Sprite name={task ? app(task) : "BrainOS"} />}
      controls={
        task && (
          <>
            <button
              aria-label="Suspend task"
              onClick={() => send({ type: "SUSPEND_TASK", taskId: task.id })}
            >
              −
            </button>
            <button
              aria-label="Close task"
              onClick={() => send({ type: "CLOSE_TASK", taskId: task.id })}
            >
              ×
            </button>
          </>
        )
      }
    >
      <div
        data-app={task ? app(task) : undefined}
        key={task?.id}
        className={"work " + (task ? task.category : "welcome")}
      >
        {cooldown > 0 && (
          <div className={frequent ? "loader intense" : "loader"}>
            <Mascot />
            <h3>Restoring context…</h3>
            <progress value={percent} max={100} />
            <p>Loading task memory · {percent}%</p>
            <small>
              {(cooldown / 1000).toFixed(1)}s left · Deadlines keep ticking
            </small>
          </div>
        )}
        {distraction > 0 && (
          <div className="interruption">
            {opened && <AppMessage event={opened} />}Back to work in{" "}
            {time(distraction)}
          </div>
        )}
        {rest > 0 && !cooldown && (
          <>
            <Mascot />
            <h3>Taking a break · {time(rest)}</h3>
          </>
        )}
        {ready && task && (
          <>
            <Activity task={task} level={level} />
            <label>
              Work · {formatPercent(task.progress)}
              <progress value={task.progress} max="100" />
            </label>
          </>
        )}
        {!task && !cooldown && !rest && !distraction && (
          <>
            <Mascot />
            <h3>Ready to work?</h3>
            <p>Open an app or select a task in Task Manager.</p>
          </>
        )}
      </div>
    </Panel>
  );
}
