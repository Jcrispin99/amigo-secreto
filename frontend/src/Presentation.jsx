import { useId, useState } from "react";
import { Palette } from "lucide-react";
import { Ballot } from "./Awards";
import { Guest, GuestInvite, GuestPage } from "./Guest";
import Reveal from "./Reveal";
import { Button } from "./shared";
import { THEMES } from "./themes";
import { t } from "./i18n";
import "./presentation.css";

/** What each design is called, and what its guests do to discover their friend. */
const designs = () => ({
  paper: [t("Papel de regalo"), t("Se jala el lazo")],
  poster: [t("Cartel chicha"), t("Se raspa")],
  mail: [t("Correo secreto"), t("Se rompe el sello")],
  machine: [t("La máquina"), t("Se juega")],
  sweater: [t("Suéter navideño"), t("Se jala el hilo")],
});

const reveals = () => ({
  surprise: [t("Con sorpresa"), t("Primero juega y luego aparece el nombre.")],
  direct: [t("Directo"), t("El nombre y los regalos se ven apenas entra.")],
});

const screens = () => ({
  invite: t("Invitación"),
  reveal: t("Descubrir"),
  awards: t("Los más"),
});

const PEOPLE = ["Luis Paz", "Rosa Gil", "Mateo Ríos", "Carla Vera"];
const GUEST = "Ana";
const colleagues = PEOPLE.map((name, id) => ({ id, name }));

/** Nobody's data: only to see how it looks. */
const sampleFriend = () => ({
  name: PEOPLE[2],
  gifts: [
    [t("Taza de cerámica"), 45],
    [t("Libro de misterio"), 39],
    [t("Café en grano"), 32],
  ].map(([title, price]) => ({ title, price })),
});

const sampleBallot = () => ({
  me: { approved: true },
  colleagues,
  awards: {
    published: false,
    categories: [
      { id: 1, title: t("El más dormilón"), votes: 9 },
      {
        id: 2,
        title: t("El más empeñoso"),
        votes: 14,
        my_vote: PEOPLE[1],
      },
    ],
  },
});

function Invitation({ event }) {
  return (
    <main className="guest-main">
      <GuestInvite
        theme={event.theme}
        business={event.business}
        message={event.welcome}
      >
        <Button>{t("Inscribirme")}</Button>
        <Button secondary>{t("Ya me inscribí")}</Button>
      </GuestInvite>
    </main>
  );
}

const SCREENS = {
  invite: Invitation,
  reveal: ({ event }) => (
    <div className="guest-main">
      <Reveal recipient={sampleFriend()} event={event} name={GUEST} />
    </div>
  ),
  awards: () => (
    <div className="guest-main">
      <GuestPage>
        <Ballot state={sampleBallot()} server={{}} />
      </GuestPage>
    </div>
  ),
};

function Phone({ event }) {
  const [screen, setScreen] = useState("invite");
  const Screen = SCREENS[screen];
  return (
    <div className="preview">
      <div className="segments" role="group" aria-label={t("Qué pantalla ver")}>
        {Object.entries(screens()).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === screen}
            onClick={() => setScreen(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="phone" role="group" aria-label={t("Vista previa")}>
        <div className="phone-screen" inert={screen !== "reveal"}>
          <Guest theme={event.theme}>
            <Screen key={event.theme + event.reveal} event={event} />
          </Guest>
        </div>
      </div>
      <p className="small-note">
        {screen === "reveal"
          ? t("Toca el celular para probarlo.")
          : t("Así lo verá tu equipo en su celular.")}
      </p>
    </div>
  );
}

/** Radio buttons as cards: {value: [name, help]}. `draw` adds something above the name. */
function Cards({ legend, className, options, value, choose, draw }) {
  const id = useId();
  return (
    <fieldset className={className}>
      <legend>{legend}</legend>
      {Object.entries(options).map(([option, [name, help]]) => (
        <div className="choice-card" key={option}>
          {draw?.(option)}
          <input
            type="radio"
            id={id + option}
            name={id}
            checked={option === value}
            onChange={() => choose(option)}
            aria-describedby={`${id + option}help`}
          />
          <label htmlFor={id + option}>{name}</label>
          <p id={`${id + option}help`}>{help}</p>
        </div>
      ))}
    </fieldset>
  );
}

function Miniature({ event }) {
  return (
    <div className="miniature" inert aria-hidden="true">
      <div className="phone-screen">
        <Guest theme={event.theme}>
          <Invitation event={event} />
        </Guest>
      </div>
    </div>
  );
}

/** How the team sees the event: the organizer chooses and tries it before saving. */
export default function Presentation({ event, act, busy }) {
  const [look, setLook] = useState({
    theme: event.theme,
    reveal: event.reveal,
    welcome: event.welcome,
  });
  const change = (field) => (value) => setLook({ ...look, [field]: value });
  function save(e) {
    e.preventDefault();
    act("organizer/presentation", look, t("Presentación guardada."));
  }
  return (
    <section className="card presentation">
      <form onSubmit={save}>
        <div className="section-heading">
          <h2>
            <Palette size={20} /> {t("¿Cómo lo verá tu equipo?")}
          </h2>
        </div>
        <Cards
          className="design-cards"
          legend={t("Diseño")}
          options={Object.fromEntries(
            THEMES.map((theme) => [theme, designs()[theme]]),
          )}
          value={look.theme}
          choose={change("theme")}
          draw={(theme) => (
            <Miniature event={{ ...event, theme, welcome: "" }} />
          )}
        />
        <Cards
          className="reveal-cards"
          legend={t("Al descubrir a su amigo secreto")}
          options={reveals()}
          value={look.reveal}
          choose={change("reveal")}
        />
        <label className="field">
          <span>{t("Tu mensaje de invitación")}</span>
          <textarea
            value={look.welcome}
            onChange={(e) => change("welcome")(e.target.value)}
            maxLength={160}
            rows={2}
          />
        </label>
        <p className="small-note">
          {t("Si lo dejas vacío, usamos uno del diseño.")}
        </p>
        <Button type="submit" disabled={busy}>
          {t("Guardar presentación")}
        </Button>
      </form>
      <Phone event={{ ...event, ...look }} />
    </section>
  );
}
