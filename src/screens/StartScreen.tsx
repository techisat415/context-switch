import { useState } from "react";
import { preview, send } from "../components/session";
import { Sound, tone, unlock } from "../components/audio";

import { Mascot } from "../components/Mascot";
export function StartScreen() {
  const [help, set] = useState(false);
  return (
    <section className="start">
      <header>
        <b>
          ▦ BrainOS　<span>v1.0</span>
        </b>
        <Sound />
      </header>
      <div className="hero">
        <Mascot />
        <h1>
          CONTEXT
          <br />
          <span>SWITCH</span>
        </h1>
        <p>Too many tasks. Too little RAM. One brain.</p>
        <button
          className="primary"
          onClick={() => {
            unlock();
            tone(523);
            send({ type: "START_GAME" });
          }}
        >
          ▶　Start game
        </button>
        <button onClick={() => set(true)}>How to play</button>
      </div>
      <footer>
        <span className="boot">▰▰▰　RAM ONLINE · SYSTEM READY</span>
        {preview ? "UI PREVIEW · SAMPLE DATA" : "180 SEC SESSION"}
      </footer>
      {help && (
        <div className="shade">
          <section className="dialog">
            <h3>How to play</h3>
            <p>
              Pick a task. Repeat tiles, rebuild phrases or hit the target to
              fill its progress bar before time runs out.
            </p>
            <p>
              Switching costs time and keeps tasks in RAM. Clear memory releases
              suspended tasks. Full RAM or zero energy ends the run.
            </p>
            <p>
              Breaks restore energy and focus. DND filters distractions. Open,
              dismiss or defer alerts to the tray.
            </p>
            <button autoFocus onClick={() => set(false)}>
              Got it
            </button>
          </section>
        </div>
      )}
    </section>
  );
}
