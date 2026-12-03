import { useId } from "react";
import { Check } from "lucide-react";
import Piece from "./Piece";
import { Button } from "./shared";
import {
  MIN_ROUND,
  approval,
  friendsText,
  kindOf,
  moves,
  needText,
  tally,
} from "./team";
import { plural, t } from "./i18n";

const PATH = "M125 253C245 253 255 100 375 100S505 253 625 253 755 100 875 100";

const waitingText = (n) =>
  plural(
    n,
    "{n} persona espera tu aprobación.",
    "{n} personas esperan tu aprobación.",
  );

const squares = ({ all, wait, miss, ready, drawn }) => [
  [
    t("Comparte el enlace"),
    plural(all, "{n} persona inscrita.", "{n} personas inscritas."),
  ],
  [t("Aprueba a tu gente"), waitingText(wait)],
  [
    t("Espera sus tres regalos"),
    t("Listas para sortear: {ready}. Sin sus tres regalos: {missing}.", {
      ready,
      missing: miss,
    }),
  ],
  [t("Sortea"), friendsText(drawn)],
];

/** What to do at each square, and the page where it is done. */
const turns = ({ wait, ready }) => [
  [t("Comparte tu enlace con el equipo."), null],
  [waitingText(wait), "people"],
  [t("Espera a que todos elijan sus regalos."), "people"],
  [
    ready < MIN_ROUND ? needText(ready) : t("Todo está listo para sortear."),
    "draw",
  ],
  [t("Tu equipo ya tiene amigo secreto."), "draw"],
];

const labels = () => ({ people: t("Ver inscritos"), draw: t("Ir a sortear") });

/** The square where the organizer is: the first move to do, or the one after the last. */
function squareOf(count) {
  const done = moves(count);
  const next = done.indexOf(false);
  return next < 0 ? done.length : next;
}

export function positionText(roster) {
  const count = tally(roster);
  const at = squareOf(count);
  const total = moves(count).length;
  if (at === total) return t("¡Llegaste a la meta!");
  return t("Vas por la casilla {n} de {total}.", { n: at + 1, total });
}

function Square({ number, done, here, title, children }) {
  return (
    <li
      className={`square ${done ? "is-done" : ""}`}
      aria-current={here ? "step" : undefined}
    >
      <span className="tile">
        {done ? <Check size={42} role="img" aria-label={t("Hecho")} /> : number}
      </span>
      {here && <Piece className="piece" />}
      <div>
        <h2>{title}</h2>
        <p>{children}</p>
      </div>
    </li>
  );
}

/** The four moves of the organizer as a board game. */
export function Board({ roster }) {
  const count = tally(roster);
  const done = moves(count);
  const here = Math.min(squareOf(count), done.length - 1);
  return (
    <section className="board">
      <svg
        className="board-path"
        viewBox="0 0 1000 400"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path className="board-edge" d={PATH} />
        <path className="board-squares" d={PATH} />
      </svg>
      <ol aria-label={t("Tu camino")}>
        {squares(count).map(([title, text], at) => (
          <Square
            key={at}
            number={at + 1}
            done={done[at]}
            here={at === here}
            title={title}
          >
            {text}
          </Square>
        ))}
      </ol>
    </section>
  );
}

const SHOWN = 3;

function Waiting({ people, act, busy }) {
  return (
    <ul className="waiting">
      {people.slice(0, SHOWN).map((person) => (
        <li key={person.id}>
          <span className="avatar" aria-hidden="true">
            {person.name.slice(0, 1)}
          </span>
          <span>
            <strong>{person.name}</strong>
            <small>{person.code}</small>
          </span>
          <Button
            className="quick"
            disabled={busy}
            onClick={approval(person, act)}
          >
            {t("Aprobar")}
          </Button>
        </li>
      ))}
    </ul>
  );
}

/** What the organizer can do now. */
export function Turn({ roster, act, busy, navigate }) {
  const id = useId();
  const count = tally(roster);
  const [text, page] = turns(count)[squareOf(count)];
  const waiting = roster.filter((person) => kindOf(person) === "wait");
  return (
    <section className="card turn" aria-labelledby={id}>
      <h2 id={id}>{t("Es tu turno")}</h2>
      <p>{text}</p>
      {waiting.length > 0 && <Waiting people={waiting} act={act} busy={busy} />}
      {page && (
        <Button secondary onClick={() => navigate(page)}>
          {labels()[page]}
        </Button>
      )}
    </section>
  );
}
