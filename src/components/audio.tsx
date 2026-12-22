import { Howl } from "howler";
import { useState } from "react";
let enabled = true,
  unlocked = false;
const sounds = new Map<number, Howl>();
export function unlock() {
  unlocked = true;
}
export function tone(hz: number) {
  if (!enabled || !unlocked) return;
  if (!sounds.has(hz)) {
    const data = new Uint8Array(1644);
    const view = new DataView(data.buffer);
    for (const [i, s] of [
      [0, "RIFF"],
      [8, "WAVEfmt "],
      [36, "data"],
    ] as const)
      data.set(new TextEncoder().encode(s), i);
    for (const [i, v] of [
      [4, 1636],
      [16, 16],
      [20, 65537],
      [24, 8000],
      [28, 8000],
      [32, 524289],
      [40, 1600],
    ])
      view.setUint32(i, v, true);
    for (let i = 0; i < 1600; i++)
      data[44 + i] =
        128 + 35 * Math.sin((i * hz * Math.PI) / 4000) * (1 - i / 1600) ** 2;
    sounds.set(
      hz,
      new Howl({
        src: ["data:audio/wav;base64," + btoa(String.fromCharCode(...data))],
        format: ["wav"],
      }),
    );
  }
  sounds.get(hz)?.play();
}
export function Sound() {
  const [on, set] = useState(enabled);
  return (
    <button
      aria-pressed={on}
      onClick={() => {
        unlock();
        enabled = !enabled;
        set(enabled);
        tone(660);
      }}
    >
      Sound {on ? "on" : "off"}
    </button>
  );
}
