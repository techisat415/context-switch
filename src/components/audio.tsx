import rainfall from "../assets/rain.wav";
import { Glyph } from "./Icons";
import { Howl } from "howler";
import { useState, useEffect } from "react";
let enabled = true,
  unlocked = false;
let rain: Howl | undefined;
export function useRain(active: boolean) {
  useEffect(() => {
    if (!active) return;
    if (unlocked && enabled) playRain();
    return () => {
      rain?.stop();
    };
  }, [active]);
}
function playRain() {
  rain ??= new Howl({ src: [rainfall], volume: 0.11, loop: true });
  if (!rain.playing()) rain.play();
}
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
      className="speaker"
      title={on ? "Mute sound" : "Enable sound"}
      aria-label="Sound"
      aria-pressed={on}
      onClick={() => {
        unlock();
        enabled = !enabled;
        set(enabled);
        if (!enabled) {
          rain?.stop();
          sounds.forEach((sound) => sound.stop());
        } else if (document.querySelector(".desktop")) playRain();
        tone(660);
      }}
    >
      <Glyph name={on ? "sound" : "mute"} />
    </button>
  );
}
