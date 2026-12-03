import { plural, t } from "./i18n";

/** Where a person is on the way to the draw. */
export function kindOf({ approved, drawn, gift_count }) {
  if (!approved) return "wait";
  if (drawn) return "drawn";
  return gift_count < 3 ? "miss" : "ready";
}

/** How many people there are of each kind, and in all. */
export function tally(roster) {
  const count = { all: roster.length, wait: 0, miss: 0, ready: 0, drawn: 0 };
  for (const person of roster) count[kindOf(person)] += 1;
  return count;
}

/** Whether each move of the organizer is done: share, approve, wait for the gifts and draw. */
export function moves({ all, wait, miss, ready, drawn }) {
  return [
    all > 0,
    all > 0 && wait === 0,
    ready + drawn > 0 && miss === 0,
    drawn > 0,
  ];
}

const DAY = 24 * 60 * 60 * 1000;

/** How many midnights are left until a date like 2026-12-23, where the visitor is. */
export function daysUntil(date) {
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return (Date.parse(date) - today) / DAY;
}

/** With fewer people it would be easy to guess who gives to whom. */
export const MIN_ROUND = 4;

export const needText = (ready) =>
  plural(
    ready,
    "Hay {n} persona lista. Se necesitan {needed} para sortear.",
    "Hay {n} personas listas. Se necesitan {needed} para sortear.",
    { needed: MIN_ROUND },
  );

export const friendsText = (drawn) =>
  plural(
    drawn,
    "{n} persona ya tiene amigo secreto.",
    "{n} personas ya tienen amigo secreto.",
  );

/** Approves a person, or takes their approval back. */
export const approval = (person, act) => () =>
  act(
    "organizer/approve",
    { id: person.id, approved: !person.approved },
    person.approved ? t("Aprobación retirada.") : t("Persona aprobada."),
  );
