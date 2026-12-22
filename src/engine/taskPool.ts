import type { Task } from "../shared/types";

// Template IDs are stable across sessions. Only the selected copies enter GameState.
function template(
  id: string,
  title: string,
  category: Task["category"],
  ramCost: number,
  energyCost: number,
  workRequired: number,
  reward: number,
  seconds: number,
): Task {
  return {
    id,
    title,
    category,
    ramCost,
    energyCost,
    workRequired,
    reward,
    deadlineMs: seconds * 1000,
    status: "pending",
    progress: 0,
  };
}
export const applications = [
  {
    name: "Essay Editor",
    templates: [
      template(
        "essay-outline",
        "Outline an essay",
        "academic",
        23,
        3,
        4,
        180,
        90,
      ),
      template(
        "essay-notes",
        "Summarize lecture notes",
        "academic",
        21,
        3,
        4,
        165,
        85,
      ),
      template(
        "essay-report",
        "Complete a report",
        "academic",
        27,
        3,
        5,
        220,
        105,
      ),
      template(
        "t-assignment",
        "Write an assignment",
        "academic",
        25,
        3,
        5,
        200,
        90,
      ),
    ],
  },
  {
    name: "CodeLab",
    templates: [
      template("t-dsa", "Practice binary search", "career", 20, 3, 4, 150, 150),
      template("code-debug", "Debug code", "career", 22, 3, 4, 165, 145),
      template(
        "code-solve",
        "Solve a DSA problem",
        "career",
        24,
        3,
        5,
        195,
        155,
      ),
      template(
        "code-function",
        "Implement a function",
        "career",
        21,
        3,
        4,
        160,
        140,
      ),
    ],
  },
  {
    name: "CareerPortal",
    templates: [
      template("t-oa", "Complete an OA", "career", 30, 4, 5, 300, 120),
      template(
        "career-apply",
        "Submit an application",
        "career",
        26,
        3,
        4,
        220,
        110,
      ),
      template("career-resume", "Update resume", "career", 25, 3, 4, 210, 115),
      template(
        "career-interview",
        "Prepare for an interview",
        "career",
        28,
        4,
        5,
        280,
        125,
      ),
    ],
  },
  {
    name: "GroceryList",
    templates: [
      template("grocery-buy", "Buy groceries", "personal", 16, 2, 3, 110, 180),
      template("grocery-room", "Organize room", "personal", 19, 2, 4, 130, 180),
      template(
        "grocery-list",
        "Prepare a shopping list",
        "personal",
        14,
        2,
        3,
        100,
        180,
      ),
    ],
  },
  {
    name: "CampusMail",
    templates: [
      template("mail-mentor", "Reply to mentor", "career", 11, 2, 2, 105, 65),
      template("t-email", "Email professor", "academic", 10, 2, 2, 100, 60),
      template(
        "mail-project",
        "Coordinate group project",
        "academic",
        14,
        2,
        3,
        130,
        75,
      ),
    ],
  },
  {
    name: "CallHome",
    templates: [
      template("t-home", "Call parents", "personal", 15, 2, 3, 100, 135),
      template(
        "call-friend",
        "Respond to a friend",
        "social",
        12,
        2,
        3,
        95,
        130,
      ),
    ],
  },
] as const;

type Application = (typeof applications)[number]["name"];
const byId = new Map<string, Application>();
for (const { name, templates } of applications)
  for (const task of templates) byId.set(task.id, name);

export function app(task: Task): Application {
  const name = byId.get(task.id);
  if (!name) throw new Error("Unknown task template: " + task.id);
  return name;
}

export function selectLineup(
  previous: readonly string[],
  random: () => number = Math.random,
): Task[] {
  const tasks = applications.map(({ templates }) => ({
    ...templates[Math.floor(random() * templates.length)],
  }));
  // Keep replay distinct even with a constant random source.
  if (tasks.every((task, i) => task.id === previous[i])) {
    const choices = applications[0].templates;
    tasks[0] = {
      ...choices[
        (choices.findIndex((t) => t.id === tasks[0].id) + 1) % choices.length
      ],
    };
  }
  return tasks;
}
