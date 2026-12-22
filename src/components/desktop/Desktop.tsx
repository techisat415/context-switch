import { formatScore, percent } from "../format";
import { requiredTasks } from "../outcome";
import { useState, useEffect } from "react";
import type { GameEvent, Task } from "../../shared/types";
import { useGame, send, store } from "../session";
import { loaded, projection, pressure } from "../metrics";
import { Sound, tone } from "../audio";
import { Sprite, Glyph } from "../Icons";
import { app, applications } from "../../engine/taskPool";
import { TaskManager, TaskWindow } from "../windows/Tasks";
import { NotificationCenter } from "../notifications/NotificationCenter";
import { ResourceHUD } from "../hud/ResourceHUD";
import { Memory } from "../hud/Memory";
import { Mascot } from "../Mascot";

export function Taskbar({
  show,
  select,
  manage,
}: {
  select: (t: Task) => void;
  show: (e: GameEvent) => void;
  manage: () => void;
}) {
  const tasks = useGame((g) => g.tasks);
  const dnd = useGame((g) => g.dndEnabled);
  return (
    <footer>
      <button className="launcher" title="Toggle task manager" onClick={manage}>
        <Glyph name="tasks" /> Tasks
      </button>
      <div className="processes">
        {tasks.filter(loaded).map((t) => (
          <button
            key={t.id}
            title={t.title}
            className={t.status}
            onClick={() => select(t)}
          >
            <Sprite name={app(t)} />
            {t.status === "suspended" && "Ⅱ "}
            {app(t)}
          </button>
        ))}
      </div>

      <button
        title={dnd ? "DND on · Filtering alerts" : "Do not disturb"}
        aria-label="Do not disturb"
        aria-pressed={dnd}
        onClick={() => send({ type: "TOGGLE_DND" })}
      >
        <Glyph name="moon" />
      </button>
      <button
        title="Take break"
        aria-label="Take break"
        onClick={() => send({ type: "TAKE_BREAK" })}
      >
        <Glyph name="cup" />
      </button>
      <button
        title="Clear memory"
        aria-label="Clear memory"
        onClick={() => send({ type: "CLEAR_MEMORY" })}
      >
        <Glyph name="broom" />
      </button>
      <NotificationCenter show={show} />
      <Sound />
      <button
        title="Pause"
        aria-label="Pause"
        onClick={() => send({ type: "PAUSE_GAME" })}
      >
        <Glyph name="pause" />
      </button>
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
          ? "✓ Task complete" +
            (g.score > p.score
              ? " · +" + formatScore(g.score - p.score) + " XP"
              : "")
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
  const showMascot = useGame(
    (g) => !!g.activeTaskId && !g.switchCooldownMs && !g.breakRemainingMs,
  );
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
          {showMascot && <Mascot />}
          {feedback && <strong>{feedback}　</strong>}
          {low && "Low energy · Take a break　"}
          {band === "critical"
            ? "⚠ Critical RAM · Clear memory"
            : band === "warning"
              ? "⚠ Memory pressure · Close suspended tasks"
              : "Finish tasks before their deadlines"}
          <span>
            {done} completed · Goal {requiredTasks(tasks.length)} of{" "}
            {tasks.length}
          </span>
        </div>
        <div className={"workspace " + (manager ? "" : "solo")}>
          <nav aria-label="Applications">
            {applications.map(({ name }) => {
              const t = tasks.find((task) => app(task) === name);
              const settled =
                t?.status === "completed" || t?.status === "failed";
              return (
                <button
                  key={name}
                  disabled={!t || settled}
                  title={
                    t
                      ? t.title +
                        " · " +
                        t.status +
                        (settled
                          ? ""
                          : " · Projected RAM " +
                            percent(projection(t, ram).total))
                      : name
                  }
                  className={t?.status}
                  onClick={() => t && select(t)}
                >
                  <Sprite name={name} />
                  {name}
                </button>
              );
            })}
          </nav>
          <TaskWindow opened={opened} />
          {manager && (
            <TaskManager select={select} hide={() => toggle(false)} />
          )}
        </div>
        <Taskbar
          select={select}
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
                  {target.title} · {percent(ram)} + {target.ramCost} →{" "}
                  {percent(ram + target.ramCost)}
                </p>
                <p>
                  {ram + target.ramCost >= 100
                    ? "Opening this app will end the session immediately at 100% RAM."
                    : "Memory pressure reduces efficiency."}{" "}
                  Close suspended tasks to free space.
                </p>
                <button autoFocus onClick={() => ask(undefined)}>
                  Cancel
                </button>{" "}
                <button
                  onClick={() => {
                    ask(undefined);
                    inspect(true);
                  }}
                >
                  Review memory
                </button>{" "}
                <button onClick={() => select(target, true)}>
                  {ram + target.ramCost >= 100
                    ? "Open and end session"
                    : "Open anyway"}
                </button>
              </section>
            )
          )}
        </div>
      )}
    </>
  );
}
