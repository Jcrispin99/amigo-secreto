import { Users } from "lucide-react";
import { Badge, PageTitle } from "./shared";

function drawStatus(person) {
  if (!person.approved) return { label: "Por aprobar", muted: true };
  if (person.drawn) return { label: "En el sorteo", muted: false };
  if (person.gift_count < 3) return { label: "Faltan regalos", muted: true };
  return { label: "Lista para sortear", muted: false };
}

function Row({ person, act, ask, busy }) {
  const status = drawStatus(person);
  const approve = () =>
    act(
      "organizer/approve",
      { id: person.id, approved: !person.approved },
      person.approved ? "Aprobación retirada." : "Persona aprobada.",
    );
  const reject = () =>
    ask({
      title: `¿Rechazar a ${person.name}?`,
      message:
        "Se borrará su inscripción y sus regalos. Podrá inscribirse otra vez.",
      action: () =>
        act("organizer/reject", { id: person.id }, "Inscripción rechazada."),
    });
  const resetPin = () =>
    ask({
      title: `¿Dar una clave nueva a ${person.name}?`,
      message:
        "Su clave actual dejará de funcionar. Verás una clave temporal para entregarle en privado.",
      action: () =>
        act(
          "organizer/reset-pin",
          { id: person.id },
          ({ pin }) =>
            `Clave temporal de ${person.name}: ${pin}. Entrégasela en privado; al entrar elegirá la suya.`,
        ),
    });
  return (
    <tr>
      <td>
        <strong>{person.name}</strong>
        <small>{person.code}</small>
      </td>
      <td>{person.gift_count}/3</td>
      <td>
        <Badge muted={status.muted}>{status.label}</Badge>
      </td>
      <td>
        <button
          className="table-action"
          disabled={busy || person.drawn}
          onClick={approve}
        >
          {person.approved ? "Retirar aprobación" : "Aprobar"}
        </button>
        <button className="table-action" disabled={busy} onClick={resetPin}>
          Nueva clave
        </button>
        {!person.approved && (
          <button
            className="table-action danger"
            disabled={busy}
            onClick={reject}
          >
            Rechazar
          </button>
        )}
      </td>
    </tr>
  );
}

export default function Roster({ roster, act, ask, busy }) {
  return (
    <>
      <PageTitle eyebrow="QUIÉNES PARTICIPAN" title="Equipo">
        Aprueba solo a quienes reconozcas.
      </PageTitle>
      <section className="card">
        <div className="section-heading">
          <h2>
            <Users size={20} /> Inscritos
          </h2>
          <Badge>{roster.length}</Badge>
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Persona</th>
                <th>Regalos</th>
                <th>Estado</th>
                <th>Acción</th>
              </tr>
            </thead>
            <tbody>
              {roster.map((person) => (
                <Row
                  key={person.id}
                  person={person}
                  act={act}
                  ask={ask}
                  busy={busy}
                />
              ))}
            </tbody>
          </table>
          {roster.length === 0 && (
            <p className="small-note">
              Todavía no hay inscritos. Comparte tu enlace de invitación.
            </p>
          )}
        </div>
      </section>
    </>
  );
}
