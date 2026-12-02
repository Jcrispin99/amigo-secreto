import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Gift,
  Heart,
  LogOut,
  RefreshCw,
  Sparkles,
  X,
} from "lucide-react";
import { MadeBy } from "./Ikoodev";
import { Brand, Button, Confirmation, GiftArt } from "./shared";
import { showTheme } from "./themes";
import { countryNames, flag } from "./country";
import { LANGUAGES, localeIn, setLocale, t, useLocale } from "./i18n";

function Notice({ notice, close }) {
  if (!notice) return null;
  return (
    <div
      className={`notice ${notice.error ? "error" : "success"}`}
      role={notice.error ? "alert" : "status"}
    >
      <span>{notice.text}</span>
      <button aria-label={t("Cerrar mensaje")} onClick={close}>
        <X size={18} />
      </button>
    </div>
  );
}

function Loading({ server }) {
  return (
    <div className="loading-page">
      <Brand />
      <p>{t("Preparando un poquito de magia…")}</p>
      <Button secondary disabled={server.busy} onClick={server.refresh}>
        {t("Volver a intentar")}
      </Button>
    </div>
  );
}

/** Messages and questions around a screen, which is drawn once its data is here, in its design. */
export function Frame({ server, children }) {
  const theme = server.data?.theme;
  useEffect(() => showTheme(theme), [theme]);
  return (
    <>
      <a className="skip-link" href="#main">
        {t("Saltar al contenido")}
      </a>
      <Notice notice={server.notice} close={server.closeNotice} />
      {server.data ? children(server.data) : <Loading server={server} />}
      <Confirmation
        dialog={server.dialog}
        busy={server.busy}
        close={server.closeDialog}
        confirm={server.confirm}
      />
    </>
  );
}

function Choice({ label, value, options, choose }) {
  return (
    <label className="field">
      <span>{label}</span>
      <select value={value} onChange={(e) => choose(e.target.value)}>
        {options.map(({ code, name }) => (
          <option key={code} value={code}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}

/** A flag that opens the choice of country, which brings its language, and of language. */
function LanguageSelect() {
  const locale = useLocale();
  const [language, country] = locale.split("-");
  const languages = Object.entries(LANGUAGES);
  return (
    <div className="language">
      <button className="language-button" popoverTarget="language">
        <img
          src={flag(country)}
          alt={t("País e idioma")}
          width="24"
          height="16"
        />
        {LANGUAGES[language]}
      </button>
      <div
        className="language-panel"
        id="language"
        popover="auto"
        role="group"
        aria-label={t("País e idioma")}
      >
        <Choice
          label={t("País")}
          value={country}
          options={countryNames(locale)}
          choose={(chosen) => setLocale(localeIn(chosen))}
        />
        <Choice
          label={t("Idioma")}
          value={language}
          options={languages.map(([code, name]) => ({ code, name }))}
          choose={(chosen) => setLocale(`${chosen}-${country}`)}
        />
      </div>
    </div>
  );
}

function NavItem({ item, current, navigate }) {
  const Icon = item.icon;
  return (
    <button
      className={`nav-item ${current === item.id ? "active" : ""}`}
      aria-current={current === item.id ? "page" : undefined}
      onClick={() => navigate(item.id)}
    >
      <Icon size={19} />
      <span>{item.label}</span>
    </button>
  );
}

/** The screens of someone who is inside. `pages` are {id, label, icon, draw}; a `corner` one is a small icon. */
export function Shell({ server, event, who, role, pages, logout }) {
  const [current, setCurrent] = useState(pages[0].id);
  function navigate(id) {
    setCurrent(id);
    server.closeNotice();
  }
  const page = pages.find(({ id }) => id === current) ?? pages[0];
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Brand />
        <div className="sidebar-label">{event.business.toUpperCase()}</div>
        <nav aria-label={t("Navegación principal")}>
          {pages
            .filter((item) => !item.corner)
            .map((item) => (
              <NavItem
                key={item.id}
                item={item}
                current={page.id}
                navigate={navigate}
              />
            ))}
        </nav>
        <div className="profile">
          <span className="avatar">{who.slice(0, 1)}</span>
          <div>
            <strong>{who}</strong>
            <small>{role}</small>
          </div>
          {pages
            .filter((item) => item.corner)
            .map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                className="icon-button"
                aria-label={label}
                title={label}
                aria-current={page.id === id ? "page" : undefined}
                onClick={() => navigate(id)}
              >
                <Icon size={18} />
              </button>
            ))}
          <button
            className="icon-button"
            aria-label={t("Cerrar sesión")}
            title={t("Cerrar sesión")}
            disabled={server.busy}
            onClick={logout}
          >
            <LogOut size={18} />
          </button>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <span>
            <span className="status-dot" />
            {event.name}
          </span>
          <LanguageSelect />
          <button
            className="refresh"
            disabled={server.busy}
            onClick={server.refresh}
          >
            <RefreshCw size={15} />
            <span>{t("Actualizar")}</span>
          </button>
        </header>
        <main className="main-content" id="main">
          {page.draw(navigate)}
        </main>
        <footer className="app-footer">
          <MadeBy place="pie" />
        </footer>
      </div>
    </div>
  );
}

/** The screen of someone who is outside: a story on one side and a card on the other. */
export function Outside({ title, text, place, children }) {
  return (
    <div className="auth-page">
      <header className="auth-header">
        <Brand />
        <LanguageSelect />
      </header>
      <main className="auth-layout" id="main">
        <section className="auth-story">
          <h1>{title}</h1>
          <p>{text}</p>
          <GiftArt />
          <div className="story-bottom">
            <span>
              <Gift size={17} /> {t("Amigo secreto")}
            </span>
            <span>
              <Heart size={17} /> {t("Buenos deseos")}
            </span>
            <span>
              <Sparkles size={17} /> {t("Tu equipo")}
            </span>
          </div>
        </section>
        <section className="auth-card card">{children}</section>
      </main>
      <footer className="app-footer">
        <MadeBy place={place} />
      </footer>
    </div>
  );
}

/** A form that sends its fields as they are named. */
export function OutsideForm({
  title,
  text,
  submit,
  busy,
  back,
  send,
  children,
}) {
  async function submitted(e) {
    e.preventDefault();
    const form = e.currentTarget;
    if (await send(Object.fromEntries(new FormData(form)))) form.reset();
  }
  return (
    <>
      {back && (
        <button className="back-link" onClick={back}>
          <ArrowLeft size={15} /> {t("Volver")}
        </button>
      )}
      <h2>{title}</h2>
      <p>{text}</p>
      <form onSubmit={submitted} className="form-stack">
        {children}
        <Button disabled={busy} type="submit">
          {submit}
          <ArrowRight size={18} aria-hidden="true" />
        </Button>
      </form>
    </>
  );
}
