import { money } from "./shared";
import { daysUntil } from "./team";
import { plural, t } from "./i18n";

function planFact({ people, free, due, too_big }) {
  if (due || too_big) return [t("Tu grupo necesita el plan Pro")];
  if (people > free) return [t("Plan Pro activo")];
  return [
    t("Plan gratis · {people} de {free} personas", { people, free }),
    people,
  ];
}

function dateFact({ date }) {
  if (!date) return [t("Sin fecha")];
  const days = daysUntil(date);
  if (days < 0) return [t("El intercambio ya pasó")];
  if (days === 0) return [t("¡Es hoy!")];
  return [plural(days, "Falta {n} día", "Faltan {n} días"), days];
}

function budgetFact({ budget, currency }) {
  const amount = money(budget, currency);
  return [t("{amount} por regalo", { amount }), amount];
}

/** A text with its number in big letters. */
function Fact({ text, number }) {
  const [before] = text.split(number, 1);
  return (
    <li>
      {before}
      {number !== undefined && <b>{number}</b>}
      {text.slice(before.length + String(number ?? "").length)}
    </li>
  );
}

/** What the organizer wants to have in sight on every page. */
export default function Facts({ event, billing }) {
  const facts = [planFact(billing), dateFact(event), budgetFact(event)];
  return (
    <ul className="facts-bar" aria-label={t("Tu evento")}>
      {facts.map(([text, number]) => (
        <Fact key={text} text={text} number={number} />
      ))}
    </ul>
  );
}
