import { useState } from "react";
import {
  Award,
  Gift,
  HeartHandshake,
  KeyRound,
  LockKeyhole,
} from "lucide-react";
import { request, stateOf } from "./api";
import { Ballot } from "./Awards";
import Gifts from "./Gifts";
import { Frame, Outside, OutsideForm, Shell } from "./Layout";
import {
  Button,
  Field,
  GiftLinks,
  PageTitle,
  PinField,
  dateLabel,
  money,
} from "./shared";
import useServer from "./useServer";
import { t } from "./i18n";

function CodeField() {
  return (
    <>
      <Field
        label={t("Tu código")}
        name="code"
        autoComplete="username"
        autoCapitalize="characters"
        maxLength={30}
        aria-describedby="code-help"
        required
      />
      <p className="small-note" id="code-help">
        {t("El de trabajador, o un apodo que recuerdes.")}
      </p>
    </>
  );
}

function Entry({ invitation, invite, server }) {
  const [mode, setMode] = useState("welcome");
  const { act, busy } = server;
  const back = () => setMode("welcome");
  const open = invitation.registration === "open";
  if (mode === "register")
    return (
      <OutsideForm
        title={t("Inscríbete")}
        text={t("Tu organizador confirmará tu inscripción.")}
        submit={t("Listo, inscribirme")}
        busy={busy}
        back={back}
        send={(values) => act("participant/register", { invite, ...values })}
      >
        <CodeField />
        <Field
          label={t("Nombres")}
          name="first_name"
          autoComplete="given-name"
          maxLength={80}
          required
        />
        <Field
          label={t("Apellidos")}
          name="last_name"
          autoComplete="family-name"
          maxLength={80}
          required
        />
        <PinField label={t("Clave de 6 números")} name="pin" isNew />
        <p className="small-note">
          {t("La usarás para volver a entrar. No uses la de tu banco.")}
        </p>
      </OutsideForm>
    );
  if (mode === "login")
    return (
      <OutsideForm
        title={t("Bienvenido de nuevo")}
        text={t("Entra con tu código y tu clave.")}
        submit={t("Entrar")}
        busy={busy}
        back={back}
        send={(values) => act("participant/login", { invite, ...values })}
      >
        <CodeField />
        <PinField label={t("Clave de 6 números")} name="pin" />
        <p className="small-note">
          {t("¿Olvidaste tu clave? Pide una nueva a tu organizador.")}
        </p>
      </OutsideForm>
    );
  return (
    <>
      <h2>{invitation.event}</h2>
      <p>
        {t("Cuenta qué te gustaría recibir y descubre a quién sorprender.")}
      </p>
      <Button disabled={!open} onClick={() => setMode("register")}>
        {t("Inscribirme")}
      </Button>
      <Button secondary onClick={() => setMode("login")}>
        {t("Ya me inscribí")}
      </Button>
      {!open && (
        <p className="small-note">
          {t(
            "Las inscripciones están cerradas. Si ya te inscribiste, puedes entrar.",
          )}
        </p>
      )}
    </>
  );
}

function ChangePin({ act, busy }) {
  return (
    <OutsideForm
      title={t("Elige tu clave")}
      text={t("Seis números que recuerdes y que nadie adivine.")}
      submit={t("Guardar mi clave")}
      busy={busy}
      send={(values) =>
        act("participant/change-pin", values, t("Tu clave cambió."))
      }
    >
      <PinField label={t("Clave actual")} name="current_pin" />
      <PinField label={t("Clave nueva")} name="pin" isNew />
    </OutsideForm>
  );
}

function waitingReason({ me, gifts }) {
  if (!me.approved)
    return [
      t("Falta que te aprueben"),
      t(
        "Tu organizador revisará tu inscripción. Mientras tanto, escribe tus tres deseos.",
      ),
    ];
  if (gifts.length < 3)
    return [
      t("Completa tus tres regalos"),
      t("Cuando tu lista esté completa, entrarás en el próximo sorteo."),
    ];
  return [
    t("Espera el sorteo"),
    t("Tu lista está completa. Aquí verás a quién regalarle."),
  ];
}

function Waiting({ state }) {
  const [title, text] = waitingReason(state);
  return (
    <>
      <PageTitle
        eyebrow={state.event.business.toUpperCase()}
        title={t("Hola, {name} ✧", { name: state.me.name.split(" ")[0] })}
      >
        {t("Cuenta qué te gustaría recibir. Tu amigo secreto elegirá uno.")}
      </PageTitle>
      <div className="info-strip status-strip">
        <LockKeyhole size={20} aria-hidden="true" />
        <div>
          <h2>{title}</h2>
          <p>{text}</p>
        </div>
      </div>
    </>
  );
}

function Recipient({ recipient, event }) {
  return (
    <section className="card recipient-card">
      <span className="empty-icon">
        <Gift size={34} />
      </span>
      <span className="eyebrow">{t("TE TOCA SORPRENDER A")}</span>
      <h1>{recipient.name}</h1>
      <p>{t("Estas son sus tres ideas. Elige una y guarda el secreto.")}</p>
      <GiftLinks gifts={recipient.gifts} currency={event.currency} />
      <p className="small-note">
        {t("Presupuesto: {amount} · Entrega: {date}", {
          amount: money(event.budget, event.currency),
          date: dateLabel(event.date),
        })}
      </p>
    </section>
  );
}

/** Before the draw, the person's own wishes; afterwards, only the card of their secret friend. */
function SecretFriend({ state, act, busy }) {
  if (state.recipient)
    return <Recipient recipient={state.recipient} event={state.event} />;
  return (
    <>
      <Waiting state={state} />
      <Gifts
        key={JSON.stringify(state.gifts)}
        state={state}
        act={act}
        busy={busy}
      />
    </>
  );
}

function Inside({ state, server }) {
  const { act, busy } = server;
  const changePin = {
    id: "pin",
    label: t("Mi clave"),
    icon: KeyRound,
    corner: true,
    draw: () => (
      <section className="card narrow">
        <ChangePin act={act} busy={busy} />
      </section>
    ),
  };
  const pages = [
    {
      id: "friend",
      label: t("Mi amigo secreto"),
      icon: HeartHandshake,
      draw: () => <SecretFriend state={state} act={act} busy={busy} />,
    },
    {
      id: "awards",
      label: t("Los más"),
      icon: Award,
      draw: () => <Ballot state={state} server={server} />,
    },
    changePin,
  ];
  return (
    <Shell
      key={state.me.must_change_pin}
      server={server}
      event={state.event}
      who={state.me.name}
      role={t("Participante")}
      pages={state.me.must_change_pin ? [changePin] : pages}
      logout={() => act("participant/logout", {})}
    />
  );
}

export default function Participant({ invite }) {
  const server = useServer(async () => {
    const query = new URLSearchParams({ invite });
    const invitation = await request(`invitation?${query}`);
    const state = await stateOf("participant");
    return {
      invitation,
      state: state?.invite === invite ? state : null,
      theme: invitation.theme,
    };
  });
  return (
    <Frame server={server}>
      {({ invitation, state }) =>
        state ? (
          <Inside state={state} server={server} />
        ) : (
          <Outside
            title={t("{business} te invita", { business: invitation.business })}
            text={t(
              "Un regalo pensado con cariño. Un compañero por sorprender.",
            )}
            place="invitacion"
          >
            <Entry invitation={invitation} invite={invite} server={server} />
          </Outside>
        )
      }
    </Frame>
  );
}
