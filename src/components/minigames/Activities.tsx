import { Grocery } from "./Grocery";
import { app, Sprite } from "../Icons";
import { useEffect, useRef, useState } from "react";
import type { MiniGameProps, Task } from "../../shared/types";
import { MemoryGame } from "./MemoryGame";
import { tone } from "../audio";
import { canWork } from "../metrics";
import { store, send } from "../session";

function useRound({ onResult }: MiniGameProps) {
  const lock = useRef(false);
  const [score, set] = useState<number | null>(null);
  const [round, next] = useState(0);
  useEffect(() => {
    if (score === null) return;
    const timer = setTimeout(() => {
      lock.current = false;
      set(null);
      next((v) => v + 1);
    }, 750);
    return () => clearTimeout(timer);
  }, [score]);
  return {
    round,
    score,
    finish(accuracy: number) {
      if (lock.current) return;
      lock.current = true;
      set(accuracy);
      tone(accuracy >= 0.8 ? 880 : 240);
      onResult({ accuracy });
    },
  };
}
function Feedback({ score }: { score: number | null }) {
  return (
    <p
      role="status"
      className={score === null ? "" : score >= 0.8 ? "healthy" : "warn"}
    >
      {score === null
        ? "　"
        : (score >= 0.8 ? "✓ Nice work" : "Try again") +
          " · " +
          Math.round(score * 100) +
          "%"}
    </p>
  );
}
export function PrecisionGame(props: MiniGameProps) {
  const { round, score, finish } = useRound(props);
  const pin = useRef<HTMLSpanElement>(null);
  const width = 34 - props.difficulty * 4;
  function hit() {
    if (props.disabled || score !== null || !pin.current) return;
    const track = pin.current.parentElement!.getBoundingClientRect();
    const x = pin.current.getBoundingClientRect().left + 2;
    finish(
      Math.max(
        0,
        1 - (Math.abs((x - track.left) / track.width - 0.5) * 100) / width,
      ),
    );
  }
  return (
    <div className="activity">
      <p>Connect the call when the signal reaches the center.</p>
      <div className="track">
        <i style={{ width: width + "%" }} />
        <span
          key={round}
          ref={pin}
          style={{
            animationDuration: 1600 - props.difficulty * 155 + "ms",
            animationPlayState: score === null ? "running" : "paused",
          }}
        />
      </div>
      <button
        className="primary"
        disabled={props.disabled || score !== null}
        onClick={hit}
      >
        Connect
      </button>
      <Feedback score={score} />
    </div>
  );
}
const prompts = {
  essay: [
    "First plan then write",
    "Read the prompt carefully",
    "Support claims with evidence",
  ],
  message: [
    "Thanks for your advice",
    "Can we meet tomorrow",
    "I sent the draft",
  ],
  shopping: [
    "Milk Bread Apples Rice Tea",
    "Beans Pasta Salt Eggs Oil",
    "Limes Carrots Pears Oats Nuts",
  ],
  numbers: ["2 8 13 24 35 47 58", "3 9 14 27 33 63 71", "5 7 12 19 29 42 78"],
};
type Kind = keyof typeof prompts;
function puzzle(kind: Kind, level: number, round: number) {
  const items = prompts[kind][round % 3].split(" ").slice(0, level + 3);
  const choices = [...items];
  for (let i = choices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [choices[i], choices[j]] = [choices[j], choices[i]];
  }
  if (choices.join() === items.join()) choices.push(choices.shift()!);
  const match = kind === "shopping" || kind === "numbers";
  return {
    choices,
    answer: match ? [items[Math.floor(Math.random() * items.length)]] : items,
    match,
  };
}
export function OrderingGame(props: MiniGameProps & { kind: Kind }) {
  const { round, score, finish } = useRound(props);
  return (
    <Puzzle
      key={round}
      {...props}
      round={round}
      score={score}
      finish={finish}
    />
  );
}
function Puzzle({
  kind,
  difficulty,
  disabled,
  round,
  score,
  finish,
}: {
  kind: Kind;
  difficulty: number;
  disabled: boolean;
  round: number;
  score: number | null;
  finish: (a: number) => void;
}) {
  const [{ choices, answer, match }] = useState(() =>
    puzzle(kind, difficulty, round),
  );
  const [picked, set] = useState<string[]>([]);
  function pick(item: string) {
    const next = [...picked, item];
    set(next);
    if (next.length === answer.length)
      finish(
        next.filter((word, i) => word === answer[i]).length / answer.length,
      );
  }
  return (
    <div className="activity">
      <p>{match ? "Find the target" : "Rebuild the sentence"}</p>
      <h3>{match ? answer[0] : picked.join(" ") || "＿ ＿ ＿ ＿"}</h3>
      {choices.map((word) => (
        <button
          key={word}
          disabled={disabled || score !== null || picked.includes(word)}
          onClick={() => pick(word)}
        >
          {kind === "shopping" && <Grocery item={word} />}
          {word}
        </button>
      ))}
      <Feedback score={score} />
      {score !== null && score < 1 && !match && (
        <small>{answer.join(" ")}</small>
      )}
    </div>
  );
}

export function Activity({ task, level }: { task: Task; level: number }) {
  const [burst, pulse] = useState(0);
  const title = task.title.toLowerCase();
  const kind: Kind | null = /grocer|shop/.test(title)
    ? "shopping"
    : /binary|search|dsa/.test(title)
      ? "numbers"
      : /mentor|reply|mail/.test(title)
        ? "message"
        : /essay|outline/.test(title)
          ? "essay"
          : null;
  const timing = !kind && (/call/.test(title) || task.category === "social");
  const props: MiniGameProps = {
    taskId: task.id,
    difficulty: level,
    disabled: false,
    onResult: ({ accuracy }) => {
      if (canWork(store.getState().game, task.id)) {
        pulse((v) => v + 1);
        send({ type: "WORK_RESULT", taskId: task.id, accuracy });
      }
    },
  };
  return (
    <>
      {burst > 0 && <span className="burst" aria-hidden="true" key={burst} />}
      <small>
        <Sprite name={app(task)} /> {app(task)} /{" "}
        {kind
          ? kind === "numbers" || kind === "shopping"
            ? "Target match"
            : "Word order"
          : timing
            ? "Signal timing"
            : "Pattern recall"}{" "}
        · Lv {level}
      </small>
      {kind ? (
        <OrderingGame {...props} kind={kind} />
      ) : timing ? (
        <PrecisionGame {...props} />
      ) : (
        <MemoryGame {...props} />
      )}
    </>
  );
}
