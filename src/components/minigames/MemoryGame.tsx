import { useEffect, useState, useRef } from "react";
import type { MiniGameProps } from "../../shared/types";
import { tone } from "../audio";

export function MemoryGame(props: MiniGameProps) {
  return props.disabled ? null : <Round key={props.taskId} {...props} />;
}
function pattern(level: number) {
  return Array.from({ length: level + 2 }, () => Math.floor(Math.random() * 9));
}
function Round({ difficulty, onResult }: MiniGameProps) {
  const [tiles, set] = useState(() => pattern(difficulty));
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
          set(pattern(difficulty));
          enter([]);
          show(0);
        } else show(step + 1);
      },
      done ? 650 : step % 2 ? 100 : 310,
    );
    return () => clearTimeout(timer);
  }, [step, watching, done, difficulty]);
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
