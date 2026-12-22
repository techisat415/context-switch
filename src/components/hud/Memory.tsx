import { loaded, pressure } from "../metrics";
import { send, useGame } from "../session";
export function Memory({ close }: { close: () => void }) {
  const ram = useGame((g) => g.resources.ramUsed),
    tasks = useGame((g) => g.tasks).filter(loaded);
  const matches = tasks.reduce((n, t) => n + t.ramCost, 0) === ram;
  return (
    <section className="dialog">
      <h3>Working memory</h3>
      <p>
        {ram} / 100 RAM · {100 - ram} free
      </p>
      <div className="segments">
        {matches ? (
          tasks.map((t) => (
            <span
              key={t.id}
              className={t.status}
              style={{ width: t.ramCost + "%" }}
              title={t.title}
            >
              {t.ramCost}
            </span>
          ))
        ) : (
          <span style={{ width: ram + "%" }}>Used</span>
        )}
      </div>
      {tasks.map((t) => (
        <p className={t.status} key={t.id}>
          {t.title} · {t.ramCost}{" "}
          {t.status === "suspended" && (
            <button onClick={() => send({ type: "CLOSE_TASK", taskId: t.id })}>
              Close
            </button>
          )}
        </p>
      ))}
      {pressure(ram) !== "normal" && (
        <p className="warn">
          Memory pressure · Close suspended tasks to free RAM.
        </p>
      )}
      <button autoFocus onClick={close}>
        Back to desktop
      </button>
    </section>
  );
}
