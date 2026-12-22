import type { EventCategory, GameEvent } from "../shared/types";
import { normalize } from "./validation";

export type EventTemplate = Omit<GameEvent, "id">;
type Urgency = GameEvent["urgency"];
type Row = [title: string, message: string, urgency: Urgency];

const rows = (
  category: EventCategory,
  isImportant: boolean,
  entries: Row[],
): EventTemplate[] =>
  entries.map(([title, message, urgency]) => ({
    category,
    title,
    message,
    urgency,
    isImportant,
  }));

// Urgency deliberately does not track importance: judging that is the game.
export const FALLBACK_EVENTS: readonly EventTemplate[] = [
  ...rows("social", false, [
    [
      "One quick match?",
      "Kabir: we need a fourth player. Ten minutes, promise.",
      "high",
    ],
    [
      "Hostel group is on fire",
      "47 new messages. Someone said your name. Probably.",
      "medium",
    ],
    ["Canteen run", "Meera: going down for samosas, you in?", "low"],
    [
      "You were tagged",
      "Rohan tagged you in a very unflattering group photo.",
      "medium",
    ],
    [
      "Urgent poll",
      "Vote now: which movie on Friday? The chat is split 6 to 6.",
      "high",
    ],
    [
      "Birthday plan leak",
      "Someone made a second group without Aditi. Drama incoming.",
      "medium",
    ],
    [
      "Are you awake?",
      "Zoya: need to tell you something. It's not serious. Or is it.",
      "high",
    ],
    [
      "Meme reply needed",
      "Dev: why did nobody react to my joke. I worked hard on it.",
      "low",
    ],
    [
      "Roommate update",
      "Who finished the instant noodles? The investigation has begun.",
      "low",
    ],
    [
      "Trip chat revived",
      "The Goa plan is alive again. 23 opinions and no dates.",
      "medium",
    ],
    [
      "Voice note (4:12)",
      "Ishaan sent a voice note. It opens with a long sigh.",
      "medium",
    ],
    [
      "Terrace, five minutes",
      "Everybody is up here. Someone brought a guitar.",
      "high",
    ],
  ]),
  ...rows("entertainment", false, [
    [
      "Recommended for you",
      "Man builds an entire castle out of cardboard. Part 1 of 9.",
      "medium",
    ],
    [
      "Trending right now",
      "The confused pigeon meme has a sequel. Everyone has seen it.",
      "medium",
    ],
    [
      "New episode dropped",
      "Midnight Metro S2E7 is out. Spoilers are already spreading.",
      "high",
    ],
    [
      "Your streak is at risk",
      "Open Pixel Farm now to protect your 41-day carrot streak.",
      "high",
    ],
    [
      "Continue watching?",
      "You stopped 6 minutes before the big reveal.",
      "medium",
    ],
    [
      "Live now",
      "A streamer is attempting the impossible level blindfolded.",
      "high",
    ],
    [
      "Playlist refreshed",
      "Lo-fi beats to avoid your deadlines to. 80 new tracks.",
      "low",
    ],
    [
      "Short clip, big laughs",
      "Cat versus printer. 14 seconds. You will watch it twice.",
      "low",
    ],
    [
      "Top 10 list",
      "Ten study hacks you will watch instead of studying.",
      "medium",
    ],
    [
      "Limited game event",
      "Double gems for the next few minutes in Dungeon Duck.",
      "high",
    ],
    [
      "Trailer reaction",
      "Fans found a hidden clue in frame 312. Theories inside.",
      "low",
    ],
    [
      "Because you watched one",
      "Here are 200 more videos about restoring rusty tools.",
      "medium",
    ],
  ]),
  ...rows("career", false, [
    [
      "Application closing soon",
      "Nimbus Labs internship closes tonight. 900 people applied.",
      "high",
    ],
    [
      "Interview experience shared",
      "A classmate posted all five rounds at Orbit Systems.",
      "medium",
    ],
    [
      "Recruiter viewed you",
      "Someone from Paperplane Tech looked at your profile.",
      "medium",
    ],
    [
      "Someone got an offer",
      "Your batchmate is thrilled to announce something. Again.",
      "medium",
    ],
    [
      "Resume score: 71",
      "Three tiny changes could make it 74. Fix them now?",
      "low",
    ],
    [
      "Referral window open",
      "A senior at Quanta Foods has two referrals left.",
      "high",
    ],
    [
      "Hot skill alert",
      "Everyone is adding Quantum Spreadsheets to their profile.",
      "low",
    ],
    [
      "Mock interview slot",
      "A slot just opened. Six people are looking at it.",
      "high",
    ],
    [
      "Salary thread",
      "Interns are comparing stipends. The numbers look unreal.",
      "medium",
    ],
    [
      "Jobs you may like",
      "Chief Vibes Intern at Mango Cloud, plus 38 similar roles.",
      "low",
    ],
    [
      "Hackathon invite",
      "Team Null Pointers needs one more person by tonight.",
      "high",
    ],
    [
      "Connection request",
      "A motivational speaker you never met wants to connect.",
      "low",
    ],
  ]),
  ...rows("academic", false, [
    [
      "Does anyone have notes?",
      "The class group is asking for lecture 9 for the third time.",
      "medium",
    ],
    [
      "Rumour: surprise quiz",
      "Someone heard it from someone in section B. Unconfirmed.",
      "high",
    ],
    [
      "Assignment font debate",
      "Is it 11 or 12 point? The thread has 34 replies.",
      "low",
    ],
    [
      "Extra reading posted",
      "An optional 60-page chapter for the especially curious.",
      "low",
    ],
    [
      "Marks comparison",
      "Everyone is posting last week's lab scores. Want to look?",
      "high",
    ],
    [
      "Seminar tonight",
      "Guest talk: The Philosophy of Semicolons. Snacks provided.",
      "medium",
    ],
    [
      "Doubt thread active",
      "Question 3 has started an argument between two toppers.",
      "medium",
    ],
    [
      "Library reminder",
      "A book you never opened can be renewed again.",
      "low",
    ],
    [
      "Elective gossip",
      "Which elective is easiest? 52 people disagree.",
      "medium",
    ],
    [
      "Slides re-uploaded",
      "Lecture 4 slides, now with a slightly different title.",
      "low",
    ],
    [
      "Study group forming",
      "Starting in 5 minutes. So far they have picked a name.",
      "high",
    ],
    [
      "Course feedback form",
      "Only 25 questions. Your opinion on chairs matters.",
      "medium",
    ],
  ]),
  ...rows("system", false, [
    [
      "Theme update available",
      "BrainOS can now render daydreams in 14 new colours.",
      "medium",
    ],
    [
      "Scheduled maintenance",
      "Old song lyrics will be re-indexed later tonight.",
      "low",
    ],
    [
      "Unused memories found",
      "Review 1,204 embarrassing moments from school?",
      "high",
    ],
  ]),
  // Notices worth opening. Only the delivery policy may schedule these.
  ...rows("system", true, [
    [
      "Attention scheduler notice",
      "Review which processes are loaded before starting another.",
      "medium",
    ],
    [
      "Process health check",
      "Suspended work still holds memory. A short review is due.",
      "low",
    ],
    [
      "Session checkpoint",
      "BrainOS suggests a look at your nearest deadline.",
      "high",
    ],
  ]),
  ...rows("academic", true, [
    [
      "Assignment clarification",
      "Prof. Rao confirmed which sections the grader will check.",
      "low",
    ],
    [
      "Quiz syllabus confirmed",
      "Prof. Iyer posted the official topic list for the quiz.",
      "medium",
    ],
  ]),
  ...rows("career", true, [
    [
      "Assessment instructions",
      "The placement cell sent the rules for your scheduled OA.",
      "medium",
    ],
    [
      "Mentor replied",
      "Your mentor answered the question you asked last week.",
      "low",
    ],
  ]),
  ...rows("social", true, [
    [
      "Teammate is blocked",
      "Your club partner can't continue without your half.",
      "medium",
    ],
    [
      "Message from home",
      "Family is asking when you are free to talk today.",
      "low",
    ],
  ]),
];

/** Every Nth notification follows the fixed schedule below. */
export const POLICY_INTERVAL = 4;
const POLICY_SCHEDULE: readonly Pick<
  EventTemplate,
  "category" | "isImportant"
>[] = [
  { category: "system", isImportant: true },
  { category: "academic", isImportant: true },
  { category: "system", isImportant: false },
  { category: "career", isImportant: true },
  { category: "social", isImportant: true },
];

/** Returns the scheduled notice for a 0-based delivery slot, if there is one. */
export function policyFor(slot: number) {
  if ((slot + 1) % POLICY_INTERVAL !== 0) return null;
  const index = Math.floor(slot / POLICY_INTERVAL);
  return POLICY_SCHEDULE[index % POLICY_SCHEDULE.length];
}

/** Picks an unused template, or the least recently used once all have run. */
export function pickFallback(
  category: EventCategory,
  isImportant: boolean,
  usedTitles: readonly string[],
  random: () => number = Math.random,
): EventTemplate {
  const pool = FALLBACK_EVENTS.filter(
    (e) => e.category === category && e.isImportant === isImportant,
  );
  const used = usedTitles.map(normalize);
  const lastUse = (e: EventTemplate) => used.lastIndexOf(normalize(e.title));
  const oldest = Math.min(...pool.map(lastUse));
  const choices = pool.filter((e) => lastUse(e) === oldest);
  return choices[
    Math.min(choices.length - 1, Math.floor(random() * choices.length))
  ];
}
