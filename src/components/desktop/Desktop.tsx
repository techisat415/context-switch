import { useState, useEffect } from "react";
import type { GameEvent, Task } from "../../shared/types";
import { useGame, send, preview, store } from "../session";
import { loaded, projection, pressure } from "../metrics";
import { Sound, tone } from "../audio";
import { sampleResults } from "../preview";
import { TaskManager, TaskWindow, icons } from "../windows/Tasks";
import { NotificationCenter } from "../notifications/NotificationCenter";
import { ResourceHUD } from "../hud/ResourceHUD";
import { Memory } from "../hud/Memory";
import { Monitor } from "../../screens/StartScreen";

export function Taskbar({
  show,
  manage,
}: {
  show: (e: GameEvent) => void;
  manage: () => void;
}) {
  const dnd = useGame((g) => g.dndEnabled);
  return (
    <footer>
      <button onClick={() => send({ type: "PAUSE_GAME" })}>Ⅱ Pause</button>
      <button onClick={manage}>▤ Tasks</button>
      <button aria-pressed={dnd} onClick={() => send({ type: "TOGGLE_DND" })}>
        {dnd ? "DND · Filtering" : "DND off"}
      </button>
      <button onClick={() => send({ type: "TAKE_BREAK" })}>Take break</button>
      <button onClick={() => send({ type: "CLEAR_MEMORY" })}>
        Clear memory
      </button>
      <NotificationCenter show={show} />
      <Sound />
      {preview && <button onClick={sampleResults}>Sample results</button>}
    </footer>
  );
}
export function Desktop() {
  const [manager, toggle] = useState(true),
    [memory, inspect] = useState(false),
    [pending, ask] = useState<string>(),
    [opened, show] = useState<GameEvent>();
  const [feedback, flash] = useState("");
  const ram = useGame((g) => g.resources.ramUsed),
    low = useGame((g) => g.resources.energy < 25),
    tasks = useGame((g) => g.tasks),
    done = useGame((g) => g.stats.completedTasks);
  const target = tasks.find((t) => t.id === pending && t.status === "pending");
  const modal = !!target || memory;
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const stop = store.subscribe(({ game: g }, { game: p }) => {
      const text =
        g.stats.completedTasks > p.stats.completedTasks
          ? "✓ Task complete"
          : g.resources.ramUsed < p.resources.ramUsed
            ? "✓ Memory released"
            : g.resources.energy > p.resources.energy
              ? "ϟ Energy restored"
              : "";
      if (text) {
        flash(text);
        clearTimeout(timer);
        timer = setTimeout(() => flash(""), 1400);
      }
      if (!g.distractionRemainingMs && p.distractionRemainingMs)
        show(undefined);
    });
    return () => {
      stop();
      clearTimeout(timer);
    };
  }, []);
  function select(t: Task, confirmed = false) {
    if (!confirmed && projection(t, ram).confirm) {
      ask(t.id);
      return;
    }
    ask(undefined);
    if (t.status !== "active") send({ type: "SELECT_TASK", taskId: t.id });
    document.querySelector(".work")?.scrollIntoView({ block: "nearest" });
  }
  const band = pressure(ram);
  return (
    <>
      <section
        inert={modal}
        className={
          "desktop " +
          (low ? "low " : "") +
          (band === "critical"
            ? "critical pressure"
            : band === "warning"
              ? "pressure"
              : "")
        }
      >
        <ResourceHUD
          inspect={() => {
            tone(620);
            inspect(true);
          }}
        />
        <div className="status" role="status">
          <Monitor />
          {feedback && <strong>{feedback}　</strong>}
          {low && "Low energy · Take a break　"}
          {band === "critical"
            ? "⚠ Critical RAM · Clear memory"
            : band === "warning"
              ? "⚠ Memory pressure · Close suspended tasks"
              : preview
                ? "UI preview · Sample progress"
                : "Finish tasks before their deadlines"}
          　{done}/{tasks.length} complete
        </div>
        <div className={"workspace " + (manager ? "" : "solo")}>
          <nav>
            <Monitor />
            {tasks
              .filter((t) => t.status !== "completed" && t.status !== "failed")
              .map((t) => (
                <button
                  key={t.id}
                  title={
                    t.title +
                    " · Projected RAM " +
                    projection(t, ram).total +
                    "%"
                  }
                  className={t.status}
                  onClick={() => select(t)}
                >
                  <b>{icons[t.category]}</b>
                  {t.title}
                </button>
              ))}
          </nav>
          <TaskWindow opened={opened} />
          {manager && (
            <TaskManager select={select} hide={() => toggle(false)} />
          )}
        </div>
        <div className="processes">
          {tasks.filter(loaded).map((t) => (
            <button key={t.id} className={t.status} onClick={() => select(t)}>
              {t.status === "active" ? "●" : "Ⅱ"} {t.title}
            </button>
          ))}
        </div>
        <Taskbar
          show={show}
          manage={() => {
            toggle(!manager);
            tone(620);
          }}
        />
      </section>
      {modal && (
        <div className="shade">
          {memory ? (
            <Memory close={() => inspect(false)} />
          ) : (
            target && (
              <section
                className="dialog"
                role="alertdialog"
                aria-label="Critical RAM"
              >
                <h3 className="bad">Critical RAM</h3>
                <p>
                  {target.title} · {ram}% + {target.ramCost} →{" "}
                  {ram + target.ramCost}%
                </p>
                <p>
                  {ram + target.ramCost >= 100
                    ? "Full RAM ends the session."
                    : "Memory pressure reduces efficiency."}{" "}
                  Close suspended tasks to free space.
                </p>
                <button autoFocus onClick={() => ask(undefined)}>
                  Cancel
                </button>{" "}
                <button onClick={() => select(target, true)}>
                  Open anyway
                </button>
              </section>
            )
          )}
        </div>
      )}
    </>
  );
}
