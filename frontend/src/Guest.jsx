import { Suspense, lazy } from "react";
import { LogOut, RefreshCw } from "lucide-react";
import { MadeBy } from "./Ikoodev";
import { LanguageSelect, usePages } from "./Layout";
import { t } from "./i18n";
import "./guest.css";

/** A visitor only downloads the design of their team. */
const DESIGNS = {
  paper: lazy(() => import("./designs/Paper")),
  poster: lazy(() => import("./designs/Poster")),
  mail: lazy(() => import("./designs/Mail")),
  machine: lazy(() => import("./designs/Machine")),
  sweater: lazy(() => import("./designs/Sweater")),
};

/** One drawing of a design; see designs/scenes.jsx. */
export function Scene({ theme, name, ...props }) {
  const Design = DESIGNS[theme];
  return <Design scene={name} {...props} />;
}

/** Everything a guest sees is inside, and appears once its design is here. */
export function Guest({ theme, children }) {
  return (
    <div className={`guest guest-${theme}`} data-theme={theme}>
      <Suspense fallback={null}>
        <Scene theme={theme} name="plain" />
        {children}
      </Suspense>
    </div>
  );
}

export const GuestFoot = ({ place }) => (
  <footer className="guest-made">
    <MadeBy place={place} />
  </footer>
);

/** The first screen: who invites, and how to enter. */
export function GuestInvite({ theme, business, message, place, children }) {
  return (
    <>
      <Scene
        theme={theme}
        name="invite"
        business={business}
        message={message}
      />
      <div className="guest-actions">
        {children}
        <GuestFoot place={place} />
      </div>
    </>
  );
}

/** A form on a card, over the paper of the design. */
export function GuestForm({ theme, business, place, children }) {
  return (
    <>
      <Scene theme={theme} name="backdrop" />
      <div className="guest-card">
        <h1>{t("{business} te invita", { business })}</h1>
        {children}
      </div>
      <GuestFoot place={place} />
    </>
  );
}

export function GuestPage({ children }) {
  return (
    <div className="guest-page">
      {children}
      <GuestFoot place="pie" />
    </div>
  );
}

function RoundButton({ icon: Icon, label, ...props }) {
  return (
    <button
      className="round-button"
      aria-label={label}
      title={label}
      {...props}
    >
      <Icon size={19} aria-hidden="true" />
    </button>
  );
}

function Tabs({ pages, current, navigate }) {
  if (pages.length === 0) return null;
  return (
    <nav className="guest-tabs" aria-label={t("Navegación principal")}>
      {pages.map(({ id, label }) => (
        <button
          key={id}
          aria-current={current === id ? "page" : undefined}
          onClick={() => navigate(id)}
        >
          {label}
        </button>
      ))}
    </nav>
  );
}

/** The screens of a guest who is inside. `pages` are {id, label, icon, draw}; a `corner` one is a small icon. */
export function GuestShell({ server, theme, pages, logout }) {
  const [page, navigate] = usePages(pages, server);
  return (
    <Guest theme={theme}>
      <div className="guest-top">
        <RoundButton
          icon={RefreshCw}
          label={t("Actualizar")}
          disabled={server.busy}
          onClick={server.refresh}
        />
        {pages
          .filter(({ corner }) => corner)
          .map(({ id, label, icon }) => (
            <RoundButton
              key={id}
              icon={icon}
              label={label}
              aria-current={page.id === id ? "page" : undefined}
              onClick={() => navigate(id)}
            />
          ))}
        <RoundButton
          icon={LogOut}
          label={t("Cerrar sesión")}
          disabled={server.busy}
          onClick={logout}
        />
        <LanguageSelect />
      </div>
      <main className="guest-main" id="main">
        {page.draw(navigate)}
      </main>
      <Tabs
        pages={pages.filter(({ corner }) => !corner)}
        current={page.id}
        navigate={navigate}
      />
    </Guest>
  );
}
