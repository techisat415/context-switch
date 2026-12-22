import { pattern, useChallenge } from "./challenges";
import { useCallback, useEffect, useState, useRef } from "react";
import type { MiniGameProps } from "../../shared/types";
import { tone } from "../audio";

export function MemoryGame(props: MiniGameProps) {
  return props.disabled ? null : <Round key={props.taskId} {...props} />;
}
function Round({ difficulty, onResult }: MiniGameProps) {
  const [round, next] = useState(0);
  const advance = useCallback(() => next((v) => v + 1), []);
  return (
    <Sequence
      key={round}
      level={difficulty}
      onResult={onResult}
      next={advance}
    />
  );
}
function Sequence({
  level,
  onResult,
  next,
}: {
  level: number;
  onResult: MiniGameProps["onResult"];
  next: () => void;
}) {
  const data = useChallenge(() => ({
    tiles: pattern(level),
    delay: 450 - 30 * level,
  }));
  if (!data) return null;
  return <Recall {...data} onResult={onResult} next={next} />;
}
function Recall({
  tiles,
  delay,
  onResult,
  next,
}: {
  tiles: number[];
  delay: number;
  onResult: MiniGameProps["onResult"];
  next: () => void;
}) {
  const [step, show] = useState(0);
  const [input, enter] = useState<number[]>([]);
  const locked = useRef(false);
  const done = input.length === tiles.length;
  const watching = step < tiles.length * 2;
  const correct = input.filter((n, i) => tiles[i] === n).length;
  useEffect(() => {
    if (!watching && !done) return;
    const timer = setTimeout(
      () => {
        if (done) {
          locked.current = false;
          next();
        } else show(step + 1);
      },
      done ? 650 : step % 2 ? 110 : delay,
    );
    return () => clearTimeout(timer);
  }, [step, watching, done, delay, next]);
  function press(n: number) {
    if (locked.current || watching) return;
    const next = [...input, n];
    enter(next);
    if (next.length === tiles.length) {
      locked.current = true;
      const accuracy =
        (correct + Number(n === tiles[input.length])) / tiles.length;
      tone(accuracy === 1 ? 880 : 240);
      onResult({ accuracy });
    }
  }
  return (
    <div className="recall">
      <p aria-live="polite">
        {done
          ? correct + " / " + tiles.length + " correct"
          : watching
            ? "Watch the pattern"
            : "Repeat in order"}
      </p>
      <div className="tiles">
        {Array.from({ length: 9 }, (_, i) => (
          <button
            key={i}
            disabled={watching || done}
            className={
              watching && step % 2 === 0 && tiles[step / 2] === i ? "lit" : ""
            }
            onClick={() => press(i)}
          >
            {i + 1}
          </button>
        ))}
      </div>
      <div>
        {tiles.map((n, i) => (
          <span className={done && input[i] !== n ? "bad" : ""} key={i}>
            {" "}
            {input[i] === undefined ? "◇" : input[i] + 1}{" "}
          </span>
        ))}
      </div>
    </div>
  );
}
