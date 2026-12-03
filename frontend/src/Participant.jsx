import { useState } from "react";
import { KeyRound, LockKeyhole } from "lucide-react";
import { request, stateOf } from "./api";
import { Ballot } from "./Awards";
import Gifts from "./Gifts";
import { Guest, GuestForm, GuestInvite, GuestPage, GuestShell } from "./Guest";
import { Frame, LanguageSelect, OutsideForm } from "./Layout";
import Reveal from "./Reveal";
import { Button, Field, PageTitle, PinField } from "./shared";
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

function Register({ invite, server, back }) {
  return (
    <OutsideForm
      title={t("Inscríbete")}
      text={t("Tu organizador confirmará tu inscripción.")}
      submit={t("Listo, inscribirme")}
      busy={server.busy}
      back={back}
      send={(values) =>
        server.act("participant/register", { invite, ...values })
      }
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
}

function Login({ invite, server, back }) {
  return (
    <OutsideForm
      title={t("Bienvenido de nuevo")}
      text={t("Entra con tu código y tu clave.")}
      submit={t("Entrar")}
      busy={server.busy}
      back={back}
      send={(values) => server.act("participant/login", { invite, ...values })}
    >
      <CodeField />
      <PinField label={t("Clave de 6 números")} name="pin" />
      <p className="small-note">
        {t("¿Olvidaste tu clave? Pide una nueva a tu organizador.")}
      </p>
    </OutsideForm>
  );
}

const FORMS = { register: Register, login: Login };

function Entry({ invitation, invite, server }) {
  const [mode, setMode] = useState("welcome");
  const { theme, business, welcome } = invitation;
  const open = invitation.registration === "open";
  const Form = FORMS[mode];
  const look = { theme, business, place: "invitacion" };
  return (
    <Guest theme={theme}>
      <div className="guest-top">
        <LanguageSelect />
      </div>
      <main className="guest-main" id="main">
        {Form ? (
          <GuestForm {...look}>
            <Form
              invite={invite}
              server={server}
              back={() => setMode("welcome")}
            />
          </GuestForm>
        ) : (
          <GuestInvite {...look} message={welcome}>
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
          </GuestInvite>
        )}
      </main>
    </Guest>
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

const firstName = (me) => me.name.split(" ")[0];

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
      <PageTitle title={t("Hola, {name}", { name: firstName(state.me) })}>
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

/** Before the draw, the person's own wishes; afterwards, only the card of their secret friend. */
function SecretFriend({ state, act, busy }) {
  const { recipient, event, me } = state;
  if (recipient)
    return (
      <Reveal
        recipient={recipient}
        event={event}
        name={firstName(me)}
        seen={`seen:${state.invite}:${me.id}:${recipient.id}`}
      />
    );
  return (
    <GuestPage>
      <Waiting state={state} />
      <Gifts
        key={JSON.stringify(state.gifts)}
        state={state}
        act={act}
        busy={busy}
      />
    </GuestPage>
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
      <GuestPage>
        <section className="card">
          <ChangePin act={act} busy={busy} />
        </section>
      </GuestPage>
    ),
  };
  const pages = [
    {
      id: "friend",
      label: t("Mi amigo secreto"),
      draw: () => <SecretFriend state={state} act={act} busy={busy} />,
    },
    {
      id: "awards",
      label: t("Los más"),
      draw: () => (
        <GuestPage>
          <Ballot state={state} server={server} />
        </GuestPage>
      ),
    },
    changePin,
  ];
  return (
    <GuestShell
      key={state.me.must_change_pin}
      server={server}
      theme={state.event.theme}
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
          <Entry invitation={invitation} invite={invite} server={server} />
        )
      }
    </Frame>
  );
}
