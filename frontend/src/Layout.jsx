import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { Brand, Button, Confirmation } from "./shared";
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
export function LanguageSelect() {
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

/** Which of the pages is shown, and how to go to another one. */
export function usePages(pages, server) {
  const [current, setCurrent] = useState(pages[0].id);
  function navigate(id) {
    setCurrent(id);
    server.closeNotice();
  }
  return [pages.find(({ id }) => id === current) ?? pages[0], navigate];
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
