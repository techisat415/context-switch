import { puzzle, signal, useChallenge, type Kind } from "./challenges";
import { percent } from "../format";
import { Grocery } from "./Grocery";
import { app } from "../../engine/taskPool";
import { Sprite } from "../Icons";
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
          percent(score * 100)}
    </p>
  );
}
export function PrecisionGame(props: MiniGameProps) {
  const { round, score, finish } = useRound(props);
  return <Signal key={round} {...props} score={score} finish={finish} />;
}
function Signal(
  props: MiniGameProps & {
    score: number | null;
    finish: (accuracy: number) => void;
  },
) {
  const { score, finish } = props;
  const target = useChallenge(() => signal(props.difficulty));
  const pin = useRef<HTMLSpanElement>(null);
  if (!target) return null;
  const { center, width, ms } = target;
  function hit() {
    if (props.disabled || score !== null || !pin.current) return;
    const track = pin.current.parentElement!.getBoundingClientRect();
    const x = pin.current.getBoundingClientRect().left + 2;
    finish(
      Math.max(
        0,
        1 -
          (Math.abs((x - track.left) / track.width - center / 100) * 100) /
            width,
      ),
    );
  }
  return (
    <div className="activity">
      <p>Connect the call when the signal crosses the green zone.</p>
      <div className="track">
        <i
          style={{
            display: "block",
            marginLeft: center - width / 2 + "%",
            width: width + "%",
          }}
        />
        <span
          ref={pin}
          style={{
            animationDuration: ms + "ms",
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
export function OrderingGame(props: MiniGameProps & { kind: Kind }) {
  const { round, score, finish } = useRound(props);
  return <Puzzle key={round} {...props} score={score} finish={finish} />;
}
function Puzzle({
  kind,
  difficulty,
  disabled,
  score,
  finish,
}: {
  kind: Kind;
  difficulty: number;
  disabled: boolean;
  score: number | null;
  finish: (a: number) => void;
}) {
  const challenge = useChallenge(() => puzzle(kind, difficulty));
  const [picked, set] = useState<number[]>([]);
  if (!challenge) return null;
  const { choices, answer, match } = challenge;
  const words = picked.map((index) => choices[index].word);
  const locked = disabled || score !== null;
  return (
    <div className="activity">
      <p>{match ? "Find the target" : "Rebuild the sentence"}</p>
      <h3>{match ? answer[0] : words.join(" ") || "＿ ＿ ＿ ＿"}</h3>
      {choices.map(({ word, id }, i) => (
        <button
          key={id}
          disabled={locked || picked.includes(i)}
          onClick={() =>
            match ? finish(Number(word === answer[0])) : set([...picked, i])
          }
        >
          {kind === "shopping" && <Grocery item={word} />}
          {word}
        </button>
      ))}
      {!match && (
        <div>
          <button
            disabled={locked || !picked.length}
            onClick={() => set(picked.slice(0, -1))}
          >
            ↶ Undo
          </button>
          <button
            className="primary"
            disabled={locked || picked.length !== answer.length}
            onClick={() =>
              finish(
                words.filter((word, i) => word === answer[i]).length /
                  answer.length,
              )
            }
          >
            Submit
          </button>
        </div>
      )}
      <Feedback score={score} />
      {score !== null && score < 1 && !match && (
        <small>{answer.join(" ")}</small>
      )}
    </div>
  );
}

export function Activity({ task, level }: { task: Task; level: number }) {
  const [burst, pulse] = useState(0);
  const name = app(task);
  const kind: Kind | null =
    name === "GroceryList"
      ? "shopping"
      : name === "CodeLab"
        ? "numbers"
        : name === "CampusMail"
          ? "message"
          : name === "Essay Editor"
            ? "essay"
            : null;
  const timing = name === "CallHome";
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
