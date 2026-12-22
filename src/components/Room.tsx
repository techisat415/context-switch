import { useGame } from "./session";
import { pressure } from "./metrics";
export function Room() {
  const phase = useGame((g) => g.phase);
  const mood = useGame((g) =>
    g.breakRemainingMs ? "break" : pressure(g.resources.ramUsed),
  );
  const tired = useGame((g) => g.resources.energy < 25 && !g.breakRemainingMs);
  return (
    <div
      aria-hidden="true"
      className={"room " + phase + " " + mood + (tired ? " dim" : "")}
    >
      <div className="scene">
        <div className="rain" />
        <div className="lamp" />
        <div className="steam" />
        <div className="beacons" />
      </div>
    </div>
  );
}
