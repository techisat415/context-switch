import type { Task } from "../shared/types";

export function app(t: Task) {
  if (/binary|search|dsa|code/i.test(t.title)) return "CodeLab";
  if (/mentor|reply|mail/i.test(t.title)) return "CampusMail";
  if (/call|phone/i.test(t.title)) return "CallHome";
  if (/shop|grocer/i.test(t.title)) return "GroceryList";
  return (
    {
      academic: "Essay Editor",
      career: "CareerPortal",
      personal: "GroceryList",
      social: "CallHome",
    } as const
  )[t.category];
}
const sprites = {
  "Essay Editor": (
    <>
      <path fill="#9271d8" d="M4 1h10v2h2v2h2v14H4z" />
      <path fill="#d9ceff" d="M6 1h7v5h4v11H6z" />
      <path fill="#8056be" d="M8 8h7v1H8zm0 3h7v1H8zm0 3h4v1H8z" />
      <path fill="white" d="M3 4h4v1H3zm0 5h4v1H3zm0 5h4v1H3zm11-12v3h3z" />
    </>
  ),
  CodeLab: (
    <>
      <path fill="#2e997a" d="M1 3h18v15H1z" />
      <path fill="#73efb5" d="M1 2h18v14H1z" />
      <path fill="#11283a" d="M2 6h16v9H2zM3 3h2v2H3zm3 0h2v2H6z" />
      <path fill="#69ffbc" d="M4 8h2v1h2v3H6v1H4v-2h2v-1H4zm6 4h5v1h-5z" />
    </>
  ),
  CareerPortal: (
    <>
      <path fill="#aedcff" d="M6 2h8v5h-2V4H8v3H6z" />
      <path fill="#427ec6" d="M1 6h18v12H1z" />
      <path fill="#84caff" d="M1 5h18v6H1z" />
      <path fill="#234677" d="M1 11h18v1H1z" />
      <path fill="#ffe498" d="M8 10h4v4H8z" />
    </>
  ),
  GroceryList: (
    <>
      <path fill="#de9144" d="M2 9h16v5h-1v4H3v-4H2z" />
      <path fill="#ffdc77" d="M1 8h18v3H1zm3 4h2v4H4zm5 0h2v4H9zm5 0h2v4h-2z" />
      <path
        fill="#fff0be"
        d="M4 6h2V4h2V2h1v3H7v2H6v2H4zm12 0h-2V4h-2V2h-1v3h2v2h1v2h2z"
      />
    </>
  ),
  CampusMail: (
    <>
      <path fill="#de546d" d="M1 4h18v13H1z" />
      <path fill="#ff95a9" d="M1 5h18v10H1z" />
      <path fill="#fff0de" d="M1 4h18v2h-2v1h-2v2h-3v2H8V9H5V7H3V6H1z" />
      <path
        fill="#e06576"
        d="M1 14h2v-2h2v-2h2v2H5v2H3v1H1zm18 0h-2v-2h-2v-2h-2v2h2v2h2v1h2z"
      />
    </>
  ),
  CallHome: (
    <>
      <path
        fill="#209baf"
        d="M2 3h6v6H6v2h2v2h3v2h2v-3h6v5h-2v2h-6v-1H8v-2H5v-2H3v-3H1V4h1z"
      />
      <path
        fill="#62f0df"
        d="M2 2h5v5H5v3h2v2h2v1h3v-2h6v5h-2v1h-5v-2H8v-1H6v-2H4V9H2z"
      />
      <path
        fill="#cffaff"
        d="M11 2h4v1h2v2h1v4h-2V6h-1V5h-1V4h-3zm0 4h2v1h1v2h-2V8h-1z"
      />
    </>
  ),
  GroupChat: (
    <>
      <path fill="#53e7ad" d="M2 2h16v2h1v10h-2v1h-6v2H8v2H5v-4H1V4h1z" />
      <path fill="#143842" d="M5 8h2v2H5zm4 0h2v2H9zm4 0h2v2h-2z" />
    </>
  ),
  VideoFeed: (
    <>
      <path fill="#ff6b81" d="M1 3h18v14H1z" />
      <path fill="white" d="M7 6h2v1h2v1h2v1h2v2h-2v1h-2v1H9v1H7z" />
    </>
  ),
  BrainOS: (
    <>
      <path fill="#a99af7" d="M2 2h16v13H2zm6 13h4v2h3v1H5v-1h3z" />
      <path fill="#151c30" d="M4 4h12v9H4z" />
      <path fill="#54f2be" d="M6 6h2v3H6zm6 0h2v3h-2zm-4 4h4v1H8z" />
    </>
  ),
};
export function Sprite({ name }: { name: keyof typeof sprites }) {
  return (
    <svg
      aria-hidden="true"
      className="sprite"
      viewBox="0 0 20 20"
      shapeRendering="crispEdges"
    >
      {sprites[name]}
    </svg>
  );
}
const lines = {
  sound: "M2 9h4l5-4v14l-5-4H2z M15 8q4 4 0 8 M18 5q7 7 0 14",
  mute: "M2 9h4l5-4v14l-5-4H2z M16 9l6 6m0-6-6 6",
  moon: "M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11Z",
  cup: "M3 8h14v7q0 5-5 5H8q-5 0-5-5zM17 9h2a3 3 0 0 1 0 6h-2M7 3v2m5-2v2",
  broom: "M20 3l-9 9m2-2 4 4-4 7H3l2-7 5-6zM8 21l2-4",
  tray: "M3 14l3-10h12l3 10v6H3zM3 14h5l2 3h4l2-3h5",
  pause: "M8 5v14m8-14v14",
  energy: "M13 2 4 14h7l-1 8 10-13h-8z",
  ram: "M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3",
  focus:
    "M12 2v5m0 10v5M2 12h5m10 0h5M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0M12 12h.1",
  star: "M12 2l3 7 7 .5-5.5 5 2 7L12 18l-6.5 3.5 2-7-5.5-5L9 9z",
  clock: "M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M12 6v6l4 2",
  tasks: "M3 20V4h18v16zM7 16v-4m5 4V8m5 8v-6",
};
export function Glyph({ name }: { name: keyof typeof lines }) {
  return (
    <svg
      className="glyph"
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={name === "pause" ? 4 : 1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={lines[name]} />
    </svg>
  );
}
