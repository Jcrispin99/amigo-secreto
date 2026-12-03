import { Gift, Heart, LogOut, RefreshCw, Sparkles } from "lucide-react";
import { MadeBy } from "./Ikoodev";
import { LanguageSelect, usePages } from "./Layout";
import Piece from "./Piece";
import { Brand, RoundButton } from "./shared";
import { t } from "./i18n";
import "./panel.css";

function NavItem({ item, current, navigate }) {
  const Icon = item.icon;
  return (
    <button
      className="nav-item"
      aria-current={current === item.id ? "page" : undefined}
      onClick={() => navigate(item.id)}
    >
      <Icon size={22} aria-hidden="true" />
      <span>{item.label}</span>
      {item.waiting > 0 && (
        <span className="nav-dot" aria-hidden="true">
          {item.waiting}
        </span>
      )}
    </button>
  );
}

/** The screens of the organizer who is inside. `pages` are {id, label, icon, waiting, draw}. */
export function Shell({ server, facts, pages, logout }) {
  const [page, navigate] = usePages(pages, server);
  return (
    <div className="panel">
      <header className="panel-top">
        <Brand />
        {facts}
        <div className="panel-tools">
          <LanguageSelect />
          <RoundButton
            icon={RefreshCw}
            label={t("Actualizar")}
            disabled={server.busy}
            onClick={server.refresh}
          />
          <RoundButton
            icon={LogOut}
            label={t("Cerrar sesión")}
            disabled={server.busy}
            onClick={logout}
          />
        </div>
      </header>
      <nav className="rail" aria-label={t("Navegación principal")}>
        {pages.map((item) => (
          <NavItem
            key={item.id}
            item={item}
            current={page.id}
            navigate={navigate}
          />
        ))}
      </nav>
      <main className="panel-main" id="main">
        {page.draw(navigate)}
      </main>
      <footer className="app-footer">
        <MadeBy place="pie" />
      </footer>
    </div>
  );
}

const ROAD = "M50 220C50 90 170 60 200 150S340 240 350 90";

/** A piece on its way to a gift. */
function BoardArt() {
  return (
    <svg className="board-art" viewBox="0 0 400 270" aria-hidden="true">
      <g fill="none" strokeLinecap="round">
        <path d={ROAD} stroke="#24b88c" strokeWidth="64" />
        <path d={ROAD} stroke="#46e8b8" strokeWidth="52" />
        <path
          d={ROAD}
          stroke="#d6fff1"
          strokeWidth="36"
          strokeDasharray="1 46"
        />
      </g>
      <g transform="translate(350 66)">
        <rect x="-34" y="-22" width="68" height="56" rx="6" fill="#ff6b4a" />
        <rect x="-40" y="-34" width="80" height="20" rx="5" fill="#ff8a6e" />
        <rect x="-8" y="-34" width="16" height="68" fill="#ffd84d" />
        <path
          d="M0-34c-26 0-32-22-17-24 11-1 17 24 17 24zm0 0c26 0 32-22 17-24-11-1-17 24-17 24z"
          fill="none"
          stroke="#ffd84d"
          strokeWidth="8"
        />
      </g>
      <Piece x="10" y="120" width="76" height="104" />
    </svg>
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
          <BoardArt />
          <div className="story-bottom">
            <span>
              <Gift size={17} aria-hidden="true" /> {t("Amigo secreto")}
            </span>
            <span>
              <Heart size={17} aria-hidden="true" /> {t("Buenos deseos")}
            </span>
            <span>
              <Sparkles size={17} aria-hidden="true" /> {t("Tu equipo")}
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
