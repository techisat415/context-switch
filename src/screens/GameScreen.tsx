import { Desktop } from "../components/desktop/Desktop";
import { useGame, send } from "../components/session";
export function GameScreen() {
  const paused = useGame((g) => g.phase === "paused");
  return (
    <>
      <div inert={paused}>
        <Desktop />
      </div>
      {paused && (
        <div className="shade">
          <section className="dialog">
            <h3>Session paused</h3>
            <button
              autoFocus
              className="primary"
              onClick={() => send({ type: "RESUME_GAME" })}
            >
              Resume
            </button>{" "}
            <button onClick={() => send({ type: "RESET_GAME" })}>
              Quit to desktop
            </button>
          </section>
        </div>
      )}
    </>
  );
}
