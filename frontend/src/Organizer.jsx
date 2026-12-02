import { useState } from "react";
import {
  Award,
  CalendarDays,
  Copy,
  Home as HomeIcon,
  MessageCircle,
  Palette,
  Settings2,
  Shuffle,
  Users,
} from "lucide-react";
import { stateOf } from "./api";
import { AwardsBoard } from "./Awards";
import DrawPlanner, { drawSummary } from "./DrawPlanner";
import { Frame, Outside, OutsideForm, Shell } from "./Layout";
import { Promo } from "./Ikoodev";
import Roster from "./Roster";
import { Badge, Button, Field, GiftArt, PageTitle, Step } from "./shared";
import { THEMES } from "./themes";
import useServer from "./useServer";

function Account({ isNew }) {
  return (
    <>
      <Field
        label="Correo"
        name="email"
        type="email"
        autoComplete="username"
        maxLength={254}
        required
      />
      <Field
        label="Contraseña"
        name="password"
        type="password"
        autoComplete={isNew ? "new-password" : "current-password"}
        minLength={isNew ? 8 : undefined}
        maxLength={128}
        required
      />
    </>
  );
}

function Entry({ server, freePeople }) {
  const [mode, setMode] = useState("welcome");
  const { act, busy } = server;
  const back = () => setMode("welcome");
  if (mode === "register")
    return (
      <OutsideForm
        title="Registra tu negocio"
        text="En un minuto tendrás tu evento y tu enlace de invitación."
        submit="Crear mi evento"
        busy={busy}
        back={back}
        send={(values) => act("organizer/register", values)}
      >
        <Field
          label="Nombre del negocio"
          name="business"
          autoComplete="organization"
          maxLength={120}
          required
        />
        <Account isNew />
      </OutsideForm>
    );
  if (mode === "login")
    return (
      <OutsideForm
        title="Bienvenido de nuevo"
        text="Entra a organizar tu evento."
        submit="Entrar"
        busy={busy}
        back={back}
        send={(values) => act("organizer/login", values)}
      >
        <Account />
      </OutsideForm>
    );
  return (
    <>
      <h2>Organiza a tu equipo</h2>
      <p>
        Registra tu negocio, comparte un enlace y deja que el sorteo haga el
        resto.
      </p>
      <p className="free-note">{`Gratis hasta ${freePeople} personas.`}</p>
      <Button onClick={() => setMode("register")}>Registrar mi negocio</Button>
      <Button secondary onClick={() => setMode("login")}>
        Ya tengo cuenta
      </Button>
      <p className="auth-note">
        ¿Te invitaron a participar? Abre el enlace que te enviaron.
      </p>
    </>
  );
}

function Invitation({ invite, event, tell }) {
  const link = `${window.location.origin}/i/${invite}`;
  const text = `Participa en el amigo secreto de ${event.business}: ${link}`;
  async function copy() {
    await navigator.clipboard.writeText(link);
    tell("Enlace copiado. Pégalo en el grupo de tu equipo.");
  }
  return (
    <section className="card invitation">
      <h2>Invita a tu equipo</h2>
      <p className="small-note">
        Quien tenga este enlace podrá inscribirse. Tú apruebas a cada persona.
      </p>
      <Field
        label="Enlace de invitación"
        value={link}
        readOnly
        onFocus={(e) => e.target.select()}
      />
      <div className="button-row">
        <Button onClick={copy}>
          <Copy size={16} /> Copiar enlace
        </Button>
        <a
          className="button secondary"
          href={`https://wa.me/?text=${encodeURIComponent(text)}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          <MessageCircle size={16} /> Enviar por WhatsApp
        </a>
      </div>
    </section>
  );
}

function planText({ people, free, due, too_big }) {
  if (due || too_big) return "Tu grupo necesita el plan Pro";
  if (people > free) return "Plan Pro activo";
  return `Plan gratis · ${people} de ${free} personas`;
}

function Home({ state, server, navigate }) {
  const { roster, event } = state;
  const { drawn, ready, missing } = drawSummary(roster);
  const pending = roster.filter((person) => !person.approved).length;
  return (
    <>
      <PageTitle eyebrow="TU EVENTO" title={`Hola, ${event.business}`}>
        Sigue estos pasos para organizar tu amigo secreto.
      </PageTitle>
      <p className="plan-note">
        <Badge>{planText(state.billing)}</Badge>
      </p>
      <div className="admin-stack">
        <Invitation invite={state.invite} event={event} tell={server.tell} />
        <section className="card journey">
          <Step
            number="1"
            title="Comparte el enlace"
            done={roster.length > 0}
          >{`${roster.length} personas inscritas.`}</Step>
          <Step
            number="2"
            title="Aprueba a tu gente"
            done={roster.length > 0 && pending === 0}
          >{`${pending} esperan tu aprobación.`}</Step>
          <Step
            number="3"
            title="Espera sus tres regalos"
            done={ready + drawn > 0 && missing === 0}
          >{`${ready} listas para sortear · ${missing} sin sus tres regalos.`}</Step>
          <Step
            number="4"
            title="Sortea"
            done={drawn > 0}
          >{`${drawn} personas ya tienen amigo secreto.`}</Step>
          <div className="button-row">
            <Button secondary onClick={() => navigate("people")}>
              Ver inscritos
            </Button>
            <Button onClick={() => navigate("draw")}>Ir a sortear</Button>
          </div>
        </section>
        <Promo place="panel" />
      </div>
    </>
  );
}

function Settings({ state, act, busy }) {
  const { event, currencies } = state;
  function save(e) {
    e.preventDefault();
    const values = Object.fromEntries(new FormData(e.currentTarget));
    act("organizer/settings", values, "Datos guardados.");
  }
  return (
    <section className="card">
      <div className="section-heading">
        <h2>
          <Settings2 size={20} /> Datos del evento
        </h2>
      </div>
      <form onSubmit={save} className="settings-form">
        <Field
          label="Nombre del evento"
          name="name"
          defaultValue={event.name}
          maxLength={100}
          required
        />
        <Field
          label="Fecha del intercambio"
          name="exchange_date"
          type="date"
          defaultValue={event.date ?? ""}
        />
        <Field
          label="Presupuesto por regalo"
          name="budget"
          type="number"
          min="0"
          max="999999.99"
          step="0.01"
          defaultValue={event.budget}
          required
        />
        <label className="field">
          <span>Moneda</span>
          <select name="currency" defaultValue={event.currency}>
            {currencies.map(([code, name]) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <Button secondary disabled={busy} type="submit">
          Guardar datos
        </Button>
      </form>
    </section>
  );
}

const THEME_NAMES = {
  christmas: "Navidad",
  snow: "Nieve",
  party: "Fiesta",
  love: "Amor y amistad",
  night: "Noche",
};

function Design({ current, act, busy }) {
  const choose = (theme) =>
    act("organizer/theme", { theme }, "Diseño cambiado.");
  return (
    <section className="card">
      <div className="section-heading">
        <h2>
          <Palette size={20} /> Diseño
        </h2>
      </div>
      <p className="small-note">
        Cambia los colores y el dibujo que ve todo tu equipo.
      </p>
      <div className="theme-grid">
        {THEMES.map((theme) => (
          <button
            key={theme}
            className="theme-option"
            data-theme={theme}
            aria-pressed={theme === current}
            disabled={busy}
            onClick={() => choose(theme)}
          >
            <GiftArt />
            {THEME_NAMES[theme]}
          </button>
        ))}
      </div>
    </section>
  );
}

function Registration({ event, act, ask, busy }) {
  const open = event.registration === "open";
  const change = (value, message) =>
    act("organizer/registration", { open: value }, message);
  const close = () =>
    ask({
      title: "¿Cerrar las inscripciones?",
      message:
        "Nadie más podrá inscribirse. Quienes ya están pueden seguir entrando. Podrás abrirlas otra vez.",
      action: () => change(false, "Inscripciones cerradas."),
    });
  return (
    <section className="card control-card">
      <CalendarDays />
      <h2>Inscripciones</h2>
      <Badge muted={!open}>{open ? "Abiertas" : "Cerradas"}</Badge>
      <div className="button-row">
        <Button
          secondary
          disabled={busy}
          onClick={open ? close : () => change(true, "Inscripciones abiertas.")}
        >
          {open ? "Cerrar inscripciones" : "Abrir inscripciones"}
        </Button>
      </div>
    </section>
  );
}

function Panel({ state, server }) {
  const { act, ask, busy } = server;
  const pages = [
    {
      id: "home",
      label: "Inicio",
      icon: HomeIcon,
      draw: (navigate) => (
        <Home state={state} server={server} navigate={navigate} />
      ),
    },
    {
      id: "people",
      label: "Equipo",
      icon: Users,
      draw: () => (
        <Roster roster={state.roster} act={act} ask={ask} busy={busy} />
      ),
    },
    {
      id: "draw",
      label: "Sorteo",
      icon: Shuffle,
      draw: () => <DrawPlanner state={state} act={act} ask={ask} busy={busy} />,
    },
    {
      id: "awards",
      label: "Los más",
      icon: Award,
      draw: () => (
        <AwardsBoard awards={state.awards} act={act} ask={ask} busy={busy} />
      ),
    },
    {
      id: "event",
      label: "Evento",
      icon: Settings2,
      draw: () => (
        <>
          <PageTitle eyebrow="TU EVENTO" title="Evento">
            Estos datos los ve todo tu equipo.
          </PageTitle>
          <div className="admin-stack">
            <Settings state={state} act={act} busy={busy} />
            <Design current={state.event.theme} act={act} busy={busy} />
            <Registration event={state.event} act={act} ask={ask} busy={busy} />
          </div>
        </>
      ),
    },
  ];
  return (
    <Shell
      server={server}
      event={state.event}
      who={state.event.business}
      role="Organizador"
      pages={pages}
      logout={() => act("organizer/logout", {})}
    />
  );
}

export default function Organizer() {
  const server = useServer(async (session) => {
    const state = await stateOf("organizer");
    return {
      freePeople: session.free_people,
      state,
      theme: state?.event.theme,
    };
  });
  return (
    <Frame server={server}>
      {({ state, freePeople }) =>
        state ? (
          <Panel state={state} server={server} />
        ) : (
          <Outside
            title="El amigo secreto de tu equipo, sin papelitos."
            text="Inscripciones, regalos y sorteo en un solo lugar."
            place="entrada"
          >
            <Entry server={server} freePeople={freePeople} />
          </Outside>
        )
      }
    </Frame>
  );
}
