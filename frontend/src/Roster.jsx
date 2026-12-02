import { Users } from "lucide-react";
import { Badge, PageTitle } from "./shared";
import { t } from "./i18n";

function drawStatus(person) {
  if (!person.approved) return { label: t("Por aprobar"), muted: true };
  if (person.drawn) return { label: t("En el sorteo"), muted: false };
  if (person.gift_count < 3) return { label: t("Faltan regalos"), muted: true };
  return { label: t("Lista para sortear"), muted: false };
}

function Row({ person, act, ask, busy }) {
  const status = drawStatus(person);
  const approve = () =>
    act(
      "organizer/approve",
      { id: person.id, approved: !person.approved },
      person.approved ? t("Aprobación retirada.") : t("Persona aprobada."),
    );
  const reject = () =>
    ask({
      title: t("¿Rechazar a {name}?", { name: person.name }),
      message: t(
        "Se borrará su inscripción y sus regalos. Podrá inscribirse otra vez.",
      ),
      action: () =>
        act("organizer/reject", { id: person.id }, t("Inscripción rechazada.")),
    });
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
    <tr>
      <td>
        <strong>{person.name}</strong>
        <small>{person.code}</small>
      </td>
      <td>
        {person.gift_count}/3 <span className="phone-only">{t("regalos")}</span>
      </td>
      <td>
        <Badge muted={status.muted}>{status.label}</Badge>
      </td>
      <td>
        <button
          className="table-action"
          disabled={busy || person.drawn}
          onClick={approve}
        >
          {person.approved ? t("Retirar aprobación") : t("Aprobar")}
        </button>
        <button className="table-action" disabled={busy} onClick={resetPin}>
          {t("Nueva clave")}
        </button>
        {!person.approved && (
          <button
            className="table-action danger"
            disabled={busy}
            onClick={reject}
          >
            {t("Rechazar")}
          </button>
        )}
      </td>
    </tr>
  );
}

export default function Roster({ roster, act, ask, busy }) {
  return (
    <>
      <PageTitle eyebrow={t("QUIÉNES PARTICIPAN")} title={t("Equipo")}>
        {t("Aprueba solo a quienes reconozcas.")}
      </PageTitle>
      <section className="card">
        <div className="section-heading">
          <h2>
            <Users size={20} /> {t("Inscritos")}
          </h2>
          <Badge>{roster.length}</Badge>
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{t("Persona")}</th>
                <th>{t("Regalos")}</th>
                <th>{t("Estado")}</th>
                <th>{t("Acción")}</th>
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
              {t("Todavía no hay inscritos. Comparte tu enlace de invitación.")}
            </p>
          )}
        </div>
      </section>
    </>
  );
}
