import { useState } from "react";
import type { GameEvent } from "../../shared/types";
import { send, useGame } from "../session";
import { Glyph, Sprite } from "../Icons";
const names = {
  academic: "CampusMail",
  career: "CareerPortal",
  social: "GroupChat",
  entertainment: "VideoFeed",
  system: "BrainOS",
} as const;
export function AppMessage({ event }: { event: GameEvent }) {
  return (
    <div className={"message " + event.category + " " + event.urgency}>
      <b>
        <Sprite name={names[event.category]} /> {names[event.category]} ·{" "}
        {event.urgency}
      </b>
      <h3>{event.title}</h3>
      <div className="snippet">
        {event.category === "social" && (
          <svg
            className="avatar"
            viewBox="0 0 16 16"
            shapeRendering="crispEdges"
            aria-hidden="true"
          >
            <path fill="#aa99fc" d="M0 0h16v16H0z" />
            <path fill="#28244f" d="M4 2h8v2h2v7H3V4h1z" />
            <path fill="#ffc995" d="M5 5h5V4h1v2h1v4h-2v2H7v-2H5z" />
            <path d="M6 7h1v1H6zm4 0h1v1h-1z" />
            <path fill="#54f2be" d="M3 13h3v-1h5v1h3v3H3z" />
          </svg>
        )}
        <p>{event.message}</p>
      </div>
    </div>
  );
}
export function NotificationCenter({ show }: { show: (e: GameEvent) => void }) {
  const events = useGame((g) => g.notifications);
  const [tray, set] = useState<GameEvent[]>([]);
  const [open, toggle] = useState(false);
  const event =
    open && tray.length
      ? tray[0]
      : events.find((n) => !tray.some((t) => t.id === n.id));
  function respond(response: "open" | "defer" | "dismiss") {
    if (!event) return;
    set(
      response === "defer"
        ? [...tray, event]
        : tray.filter((n) => n.id !== event.id),
    );
    toggle(false);
    if (response === "open") show(event);
    send({ type: "RESPOND_EVENT", eventId: event.id, response });
  }
  return (
    <>
      <button
        aria-expanded={open}
        title="Notification tray"
        aria-label={"Notification tray · " + tray.length}
        disabled={!tray.length}
        onClick={() => toggle(!open)}
      >
        <Glyph name="tray" />
        {tray.length || null}
      </button>
      {event && (
        <aside key={event.id} role="status" data-app={event.category}>
          <AppMessage event={event} />
          <button className="respond" onClick={() => respond("open")}>
            Open
          </button>{" "}
          <button onClick={() => respond("dismiss")}>Dismiss</button>{" "}
          {!open && <button onClick={() => respond("defer")}>Defer</button>}
        </aside>
      )}
    </>
  );
}
