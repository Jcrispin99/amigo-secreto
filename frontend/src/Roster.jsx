import { useState } from "react";
import { Badge, Button, PageTitle } from "./shared";
import { approval, kindOf, tally } from "./team";
import { t } from "./i18n";

const kinds = () => ({
  wait: t("Por aprobar"),
  miss: t("Faltan regalos"),
  ready: t("Lista para sortear"),
  drawn: t("En el sorteo"),
});

const GEMS = [1, 2, 3];

function Gems({ count }) {
  return (
    <span
      className="gems"
      role="img"
      aria-label={t("{n} de 3 regalos", { n: count })}
    >
      {GEMS.map((gem) => (
        <i key={gem} className={gem <= count ? "is-full" : ""} />
      ))}
    </span>
  );
}

function Rejection({ person, act, ask, busy }) {
  const reject = () =>
    ask({
      title: t("¿Rechazar a {name}?", { name: person.name }),
      message: t(
        "Se borrará su inscripción y sus regalos. Podrá inscribirse otra vez.",
      ),
      action: () =>
        act("organizer/reject", { id: person.id }, t("Inscripción rechazada.")),
    });
  return (
    <button className="table-action danger" disabled={busy} onClick={reject}>
      {t("Rechazar")}
    </button>
  );
}

function NewPin({ person, act, ask, busy }) {
  const resetPin = () =>
    ask({
      title: t("¿Dar una clave nueva a {name}?", { name: person.name }),
      message: t(
        "Su clave actual dejará de funcionar. Verás una clave temporal para entregarle en privado.",
      ),
      action: () =>
        act("organizer/reset-pin", { id: person.id }, ({ pin }) =>
          t(
            "Clave temporal de {name}: {pin}. Entrégasela en privado; al entrar elegirá la suya.",
            { name: person.name, pin },
          ),
        ),
    });
  return (
    <button className="table-action" disabled={busy} onClick={resetPin}>
      {t("Nueva clave")}
    </button>
  );
}

function Approval({ person, act, busy }) {
  const change = approval(person, act);
  if (!person.approved)
    return (
      <Button className="quick" disabled={busy} onClick={change}>
        {t("Aprobar")}
      </Button>
    );
  return (
    <button
      className="table-action"
      disabled={busy || person.drawn}
      onClick={change}
    >
      {t("Retirar aprobación")}
    </button>
  );
}

function Player({ person, kind, ...actions }) {
  return (
    <li className={`player is-${kind}`}>
      <span className="player-face" aria-hidden="true">
        {person.name.slice(0, 1)}
      </span>
      <div>
        <strong>{person.name}</strong>
        <small>{person.code}</small>
        <Gems count={person.gift_count} />
        <Badge>{kinds()[kind]}</Badge>
        <Approval person={person} {...actions} />
        <NewPin person={person} {...actions} />
        {kind === "wait" && <Rejection person={person} {...actions} />}
      </div>
    </li>
  );
}

function Filters({ count, shown, show }) {
  return (
    <div className="chips" role="group" aria-label={t("Ver")}>
      {Object.entries({ all: t("Todos"), ...kinds() }).map(([kind, label]) => (
        <button
          key={kind}
          aria-pressed={kind === shown}
          onClick={() => show(kind)}
        >
          {label} <b>{count[kind]}</b>
        </button>
      ))}
    </div>
  );
}

export default function Roster({ roster, ...actions }) {
  const [shown, show] = useState("all");
  const players = roster
    .map((person) => ({ person, kind: kindOf(person) }))
    .filter(({ kind }) => shown === "all" || kind === shown);
  return (
    <>
      <PageTitle title={t("Tus jugadores")}>
        {t("Aprueba solo a quienes reconozcas.")}
      </PageTitle>
      {roster.length === 0 ? (
        <p className="card">
          {t("Todavía no hay inscritos. Comparte tu enlace de invitación.")}
        </p>
      ) : (
        <Filters count={tally(roster)} shown={shown} show={show} />
      )}
      {roster.length > 0 && players.length === 0 && (
        <p>{t("Nadie por aquí.")}</p>
      )}
      <ul className="players">
        {players.map(({ person, kind }) => (
          <Player key={person.id} person={person} kind={kind} {...actions} />
        ))}
      </ul>
    </>
  );
}
