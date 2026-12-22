import { useState } from "react";
import type { GameEvent } from "../../shared/types";
import { send, useGame } from "../session";
const icons = {
  academic: "✎",
  career: "▤",
  social: "☏",
  system: "⚙",
  entertainment: "♫",
};
const names = {
  academic: "CampusMail",
  career: "CareerFeed",
  social: "GroupChat",
  entertainment: "VideoFeed",
  system: "BrainOS",
};
export function AppMessage({ event }: { event: GameEvent }) {
  return (
    <div className={"message " + event.category + " " + event.urgency}>
      <b>
        {icons[event.category]} {names[event.category]} · {event.urgency}
      </b>
      <h3>{event.title}</h3>
      <p>{event.message}</p>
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
        disabled={!tray.length}
        onClick={() => toggle(!open)}
      >
        Tray ({tray.length})
      </button>
      {event && (
        <aside role="status">
          <AppMessage event={event} />
          <button onClick={() => respond("open")}>Open</button>{" "}
          <button onClick={() => respond("dismiss")}>Dismiss</button>{" "}
          {!open && <button onClick={() => respond("defer")}>Defer</button>}
        </aside>
      )}
    </>
  );
}
