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
import { currencyName, t } from "./i18n";

function Account({ isNew }) {
  return (
    <>
      <Field
        label={t("Correo")}
        name="email"
        type="email"
        autoComplete="username"
        maxLength={254}
        required
      />
      <Field
        label={t("Contraseña")}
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
        title={t("Registra tu negocio")}
        text={t("En un minuto tendrás tu evento y tu enlace de invitación.")}
        submit={t("Crear mi evento")}
        busy={busy}
        back={back}
        send={(values) => act("organizer/register", values)}
      >
        <Field
          label={t("Nombre del negocio")}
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
        title={t("Bienvenido de nuevo")}
        text={t("Entra a organizar tu evento.")}
        submit={t("Entrar")}
        busy={busy}
        back={back}
        send={(values) => act("organizer/login", values)}
      >
        <Account />
      </OutsideForm>
    );
  return (
    <>
      <h2>{t("Organiza a tu equipo")}</h2>
      <p>
        {t(
          "Registra tu negocio, comparte un enlace y deja que el sorteo haga el resto.",
        )}
      </p>
      <p className="free-note">
        {t("Gratis hasta {people} personas.", { people: freePeople })}
      </p>
      <Button onClick={() => setMode("register")}>
        {t("Registrar mi negocio")}
      </Button>
      <Button secondary onClick={() => setMode("login")}>
        {t("Ya tengo cuenta")}
      </Button>
      <p className="auth-note">
        {t("¿Te invitaron a participar? Abre el enlace que te enviaron.")}
      </p>
    </>
  );
}

function Invitation({ invite, event, tell }) {
  const link = `${window.location.origin}/i/${invite}`;
  const text = t("Participa en el amigo secreto de {business}: {link}", {
    business: event.business,
    link,
  });
  async function copy() {
    await navigator.clipboard.writeText(link);
    tell(t("Enlace copiado. Pégalo en el grupo de tu equipo."));
  }
  return (
    <section className="card invitation">
      <h2>{t("Invita a tu equipo")}</h2>
      <p className="small-note">
        {t(
          "Quien tenga este enlace podrá inscribirse. Tú apruebas a cada persona.",
        )}
      </p>
      <Field
        label={t("Enlace de invitación")}
        value={link}
        readOnly
        onFocus={(e) => e.target.select()}
      />
      <div className="button-row">
        <Button onClick={copy}>
          <Copy size={16} /> {t("Copiar enlace")}
        </Button>
        <a
          className="button secondary"
          href={`https://wa.me/?text=${encodeURIComponent(text)}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          <MessageCircle size={16} /> {t("Enviar por WhatsApp")}
        </a>
      </div>
    </section>
  );
}

function planText({ people, free, due, too_big }) {
  if (due || too_big) return t("Tu grupo necesita el plan Pro");
  if (people > free) return t("Plan Pro activo");
  return t("Plan gratis · {people} de {free} personas", { people, free });
}

function Home({ state, server, navigate }) {
  const { roster, event } = state;
  const { drawn, ready, missing } = drawSummary(roster);
  const pending = roster.filter((person) => !person.approved).length;
  return (
    <>
      <PageTitle
        eyebrow={t("TU EVENTO")}
        title={t("Hola, {business}", { business: event.business })}
      >
        {t("Sigue estos pasos para organizar tu amigo secreto.")}
      </PageTitle>
      <p className="plan-note">
        <Badge>{planText(state.billing)}</Badge>
      </p>
      <div className="admin-stack">
        <Invitation invite={state.invite} event={event} tell={server.tell} />
        <section className="card journey">
          <Step
            number="1"
            title={t("Comparte el enlace")}
            done={roster.length > 0}
          >
            {t("{n} personas inscritas.", { n: roster.length })}
          </Step>
          <Step
            number="2"
            title={t("Aprueba a tu gente")}
            done={roster.length > 0 && pending === 0}
          >
            {t("{pending} esperan tu aprobación.", { pending })}
          </Step>
          <Step
            number="3"
            title={t("Espera sus tres regalos")}
            done={ready + drawn > 0 && missing === 0}
          >
            {t(
              "{ready} listas para sortear · {missing} sin sus tres regalos.",
              { ready, missing },
            )}
          </Step>
          <Step number="4" title={t("Sortea")} done={drawn > 0}>
            {t("{drawn} personas ya tienen amigo secreto.", { drawn })}
          </Step>
          <div className="button-row">
            <Button secondary onClick={() => navigate("people")}>
              {t("Ver inscritos")}
            </Button>
            <Button onClick={() => navigate("draw")}>
              {t("Ir a sortear")}
            </Button>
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
    act("organizer/settings", values, t("Datos guardados."));
  }
  return (
    <section className="card">
      <div className="section-heading">
        <h2>
          <Settings2 size={20} /> {t("Datos del evento")}
        </h2>
      </div>
      <form onSubmit={save} className="settings-form">
        <Field
          label={t("Nombre del evento")}
          name="name"
          defaultValue={event.name}
          maxLength={100}
          required
        />
        <Field
          label={t("Fecha del intercambio")}
          name="exchange_date"
          type="date"
          defaultValue={event.date ?? ""}
        />
        <Field
          label={t("Presupuesto por regalo")}
          name="budget"
          type="number"
          min="0"
          max="999999.99"
          step="0.01"
          defaultValue={event.budget}
          required
        />
        <label className="field">
          <span>{t("Moneda")}</span>
          <select name="currency" defaultValue={event.currency}>
            {currencies.map((code) => (
              <option key={code} value={code}>
                {currencyName(code)}
              </option>
            ))}
          </select>
        </label>
        <Button secondary disabled={busy} type="submit">
          {t("Guardar datos")}
        </Button>
      </form>
    </section>
  );
}

const themeNames = () => ({
  christmas: t("Navidad"),
  snow: t("Nieve"),
  party: t("Fiesta"),
  love: t("Amor y amistad"),
  night: t("Noche"),
});

function Design({ current, act, busy }) {
  const choose = (theme) =>
    act("organizer/theme", { theme }, t("Diseño cambiado."));
  return (
    <section className="card">
      <div className="section-heading">
        <h2>
          <Palette size={20} /> {t("Diseño")}
        </h2>
      </div>
      <p className="small-note">
        {t("Cambia los colores y el dibujo que ve todo tu equipo.")}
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
            {themeNames()[theme]}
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
      title: t("¿Cerrar las inscripciones?"),
      message: t(
        "Nadie más podrá inscribirse. Quienes ya están pueden seguir entrando. Podrás abrirlas otra vez.",
      ),
      action: () => change(false, t("Inscripciones cerradas.")),
    });
  return (
    <section className="card control-card">
      <CalendarDays />
      <h2>{t("Inscripciones")}</h2>
      <Badge muted={!open}>{open ? t("Abiertas") : t("Cerradas")}</Badge>
      <div className="button-row">
        <Button
          secondary
          disabled={busy}
          onClick={
            open ? close : () => change(true, t("Inscripciones abiertas."))
          }
        >
          {open ? t("Cerrar inscripciones") : t("Abrir inscripciones")}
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
      label: t("Inicio"),
      icon: HomeIcon,
      draw: (navigate) => (
        <Home state={state} server={server} navigate={navigate} />
      ),
    },
    {
      id: "people",
      label: t("Equipo"),
      icon: Users,
      draw: () => (
        <Roster roster={state.roster} act={act} ask={ask} busy={busy} />
      ),
    },
    {
      id: "draw",
      label: t("Sorteo"),
      icon: Shuffle,
      draw: () => <DrawPlanner state={state} act={act} ask={ask} busy={busy} />,
    },
    {
      id: "awards",
      label: t("Los más"),
      icon: Award,
      draw: () => (
        <AwardsBoard awards={state.awards} act={act} ask={ask} busy={busy} />
      ),
    },
    {
      id: "event",
      label: t("Evento"),
      icon: Settings2,
      draw: () => (
        <>
          <PageTitle eyebrow={t("TU EVENTO")} title={t("Evento")}>
            {t("Estos datos los ve todo tu equipo.")}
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
      role={t("Organizador")}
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
            title={t("El amigo secreto de tu equipo, sin papelitos.")}
            text={t("Inscripciones, regalos y sorteo en un solo lugar.")}
            place="entrada"
          >
            <Entry server={server} freePeople={freePeople} />
          </Outside>
        )
      }
    </Frame>
  );
}
