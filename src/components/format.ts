const integer = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
export const formatScore = (value: number) => integer.format(value);
export const percent = (value: number) => Math.round(value) + "%";

function clock(seconds: number) {
  const s = Math.max(0, seconds);
  return [Math.floor(s / 60), s % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}
// A countdown must not show zero before the deadline. Report durations round to nearest.
export const time = (ms: number) => clock(Math.ceil(ms / 1000));
export const elapsedTime = (ms: number) => clock(Math.round(ms / 1000));
