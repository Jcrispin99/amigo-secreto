import { useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  Gift,
  HeartHandshake,
  Home as HomeIcon,
  KeyRound,
  LockKeyhole,
  Wallet,
} from "lucide-react";
import { request, stateOf } from "./api";
import Gifts from "./Gifts";
import { Promo } from "./Ikoodev";
import { Frame, Outside, OutsideForm, Shell } from "./Layout";
import {
  Button,
  Empty,
  Field,
  GiftArt,
  GiftLinks,
  PageTitle,
  PinField,
  Step,
  dateLabel,
  money,
} from "./shared";
import useServer from "./useServer";

function CodeField() {
  return (
    <>
      <Field
        label="Tu código"
        name="code"
        autoComplete="username"
        autoCapitalize="characters"
        maxLength={30}
        aria-describedby="code-help"
        required
      />
      <p className="small-note" id="code-help">
        El de trabajador, o un apodo que recuerdes.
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
        title="Inscríbete"
        text="Tu organizador confirmará tu inscripción."
        submit="Listo, inscribirme"
        busy={busy}
        back={back}
        send={(values) => act("participant/register", { invite, ...values })}
      >
        <CodeField />
        <Field
          label="Nombres"
          name="first_name"
          autoComplete="given-name"
          maxLength={80}
          required
        />
        <Field
          label="Apellidos"
          name="last_name"
          autoComplete="family-name"
          maxLength={80}
          required
        />
        <PinField label="Clave de 6 números" name="pin" isNew />
        <p className="small-note">
          La usarás para volver a entrar. No uses la de tu banco.
        </p>
      </OutsideForm>
    );
  if (mode === "login")
    return (
      <OutsideForm
        title="Bienvenido de nuevo"
        text="Entra con tu código y tu clave."
        submit="Entrar"
        busy={busy}
        back={back}
        send={(values) => act("participant/login", { invite, ...values })}
      >
        <CodeField />
        <PinField label="Clave de 6 números" name="pin" />
        <p className="small-note">
          ¿Olvidaste tu clave? Pide una nueva a tu organizador.
        </p>
      </OutsideForm>
    );
  return (
    <>
      <h2>{invitation.event}</h2>
      <p>Cuenta qué te gustaría recibir y descubre a quién sorprender.</p>
      <Button disabled={!open} onClick={() => setMode("register")}>
        Inscribirme
      </Button>
      <Button secondary onClick={() => setMode("login")}>
        Ya me inscribí
      </Button>
      {!open && (
        <p className="small-note">
          Las inscripciones están cerradas. Si ya te inscribiste, puedes entrar.
        </p>
      )}
    </>
  );
}

function ChangePin({ act, busy }) {
  return (
    <OutsideForm
      title="Elige tu clave"
      text="Seis números que recuerdes y que nadie adivine."
      submit="Guardar mi clave"
      busy={busy}
      send={(values) =>
        act("participant/change-pin", values, "Tu clave cambió.")
      }
    >
      <PinField label="Clave actual" name="current_pin" />
      <PinField label="Clave nueva" name="pin" isNew />
    </OutsideForm>
  );
}

function Home({ state, navigate }) {
  const { me, event, gifts, recipient } = state;
  return (
    <>
      <PageTitle
        eyebrow={event.business.toUpperCase()}
        title={`Hola, ${me.name.split(" ")[0]} ✧`}
      >
        Qué bueno tenerte aquí.
      </PageTitle>
      <section className="hero">
        <div className="hero-copy">
          <h2>
            Los mejores regalos
            <br />
            empiezan <em>contigo.</em>
          </h2>
          <p>Comparte tus tres deseos y sorprende a alguien de tu equipo.</p>
          <Button onClick={() => navigate("gifts")}>
            Escribir mis deseos <ArrowRight size={17} />
          </Button>
        </div>
        <GiftArt />
      </section>
      <div className="stats">
        <article>
          <CalendarDays />
          <div>
            <span>Nos encontramos</span>
            <strong>{dateLabel(event.date)}</strong>
          </div>
        </article>
        <article>
          <Wallet />
          <div>
            <span>Presupuesto por regalo</span>
            <strong>{money(event.budget, event.currency)}</strong>
          </div>
        </article>
      </div>
      <section className="card journey">
        <Step number="1" title="Tu lugar en el equipo" done={me.approved}>
          {me.approved
            ? "Tu participación está confirmada."
            : "Tu organizador revisará tu inscripción."}
        </Step>
        <Step number="2" title="Tus tres deseos" done={gifts.length === 3}>
          {`Llevas ${gifts.length} de 3.`}
        </Step>
        <Step number="3" title="Tu amigo secreto" done={Boolean(recipient)}>
          Lo sabrás después del sorteo.
        </Step>
      </section>
    </>
  );
}

function waitingReason({ me, gifts }) {
  if (!me.approved)
    return [
      "Falta que te aprueben",
      "Tu organizador revisará tu inscripción. Mientras tanto, completa tus regalos.",
    ];
  if (gifts.length < 3)
    return [
      "Completa tus tres regalos",
      "Cuando tu lista esté completa, entrarás en el próximo sorteo.",
    ];
  return [
    "Espera el sorteo",
    "Tu lista está completa. Aquí verás a quién regalarle.",
  ];
}

function Recipient({ state }) {
  const { recipient, event } = state;
  const [title, text] = waitingReason(state);
  return (
    <>
      <PageTitle eyebrow="GUARDA EL SECRETO" title="Tu amigo secreto">
        Un detalle elegido por ti puede alegrarle el día a alguien.
      </PageTitle>
      {recipient ? (
        <>
          <section className="card recipient-card">
            <span className="empty-icon">
              <Gift size={34} />
            </span>
            <span className="eyebrow">TE TOCA SORPRENDER A</span>
            <h2>{recipient.name}</h2>
            <p>Estas son sus tres ideas. Elige una.</p>
            <GiftLinks gifts={recipient.gifts} currency={event.currency} />
            <p className="small-note">
              {`Presupuesto: ${money(event.budget, event.currency)} · Entrega: ${dateLabel(event.date)}`}
            </p>
          </section>
          <Promo place="sorteo" />
        </>
      ) : (
        <section className="card">
          <Empty icon={LockKeyhole} title={title}>
            {text}
          </Empty>
        </section>
      )}
    </>
  );
}

function Inside({ state, server }) {
  const { act, busy } = server;
  const changePin = {
    id: "pin",
    label: "Mi clave",
    icon: KeyRound,
    draw: () => (
      <section className="card narrow">
        <ChangePin act={act} busy={busy} />
      </section>
    ),
  };
  const pages = [
    {
      id: "home",
      label: "Inicio",
      icon: HomeIcon,
      draw: (navigate) => <Home state={state} navigate={navigate} />,
    },
    {
      id: "gifts",
      label: "Mis regalos",
      icon: Gift,
      draw: () => (
        <Gifts
          key={JSON.stringify(state.gifts)}
          state={state}
          act={act}
          busy={busy}
        />
      ),
    },
    {
      id: "recipient",
      label: "Mi amigo secreto",
      icon: HeartHandshake,
      draw: () => <Recipient state={state} />,
    },
    changePin,
  ];
  return (
    <Shell
      key={state.me.must_change_pin}
      server={server}
      event={state.event}
      who={state.me.name}
      role="Participante"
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
    return { invitation, state: state?.invite === invite ? state : null };
  });
  return (
    <Frame server={server}>
      {({ invitation, state }) =>
        state ? (
          <Inside state={state} server={server} />
        ) : (
          <Outside
            title={`${invitation.business} te invita`}
            text="Un regalo pensado con cariño. Un compañero por sorprender."
            place="invitacion"
          >
            <Entry invitation={invitation} invite={invite} server={server} />
          </Outside>
        )
      }
    </Frame>
  );
}
