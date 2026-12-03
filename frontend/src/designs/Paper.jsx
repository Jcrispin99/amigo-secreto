import { useId } from "react";
import "@fontsource/bagel-fat-one/latin.css";
import "@fontsource/bagel-fat-one/latin-ext.css";
import "@fontsource-variable/figtree";
import { t } from "../i18n";
import { design, letters } from "./scenes";
import "./paper.css";

function Sheet() {
  const id = useId();
  return (
    <svg className="paper-sheet" aria-hidden="true">
      <pattern
        id={id}
        width="132"
        height="132"
        patternUnits="userSpaceOnUse"
        patternTransform="rotate(-9)"
      >
        <rect width="132" height="132" fill="#ff9cc2" />
        <circle cx="30" cy="30" r="17" fill="#ffcb2e" />
        <circle cx="30" cy="30" r="7" fill="#ff9cc2" />
        <path
          d="M74 22q9-14 18 0t18 0"
          fill="none"
          stroke="#1f3fd6"
          strokeWidth="8"
          strokeLinecap="round"
        />
        <path d="M26 82l22 34H4z" fill="#f0432f" />
        <path
          d="M98 74l6 14 15 1-12 10 4 15-13-8-13 8 4-15-12-10 15-1z"
          fill="#fff"
        />
        <circle cx="66" cy="66" r="5" fill="#1f3fd6" />
        <circle cx="66" cy="126" r="5" fill="#f0432f" />
      </pattern>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}

function Bow() {
  return (
    <svg width="236" height="176" viewBox="0 0 236 176" aria-hidden="true">
      <path
        d="M112 84C92 120 70 140 44 170l32-6 8 12c20-28 34-56 40-84zM124 84c20 36 42 56 68 86l-32-6-8 12c-20-28-34-56-40-84z"
        fill="#c92e1d"
      />
      <path
        d="M118 80C84 14 14-4 8 34c-6 42 54 66 110 52zM118 80c34-66 104-84 110-46 6 42-54 66-110 52z"
        fill="#f0432f"
      />
      <path
        d="M112 78C88 46 48 30 36 44c-9 14 32 34 76 36zM124 78c24-32 64-48 76-34 9 14-32 34-76 36z"
        fill="#b4261a"
      />
      <rect x="96" y="60" width="44" height="46" rx="15" fill="#ff6a55" />
    </svg>
  );
}

const Backdrop = () => <Sheet />;

function Invite({ business, message }) {
  return (
    <>
      <Sheet />
      <div className="paper-ribbon" />
      <div className="paper-knot">
        <Bow />
      </div>
      <div className="paper-tag">
        <h1>
          <span className="paper-from">
            {t("{business} te invita", { business })}
          </span>{" "}
          <span className="paper-big" style={letters(t("Amigo secreto"))}>
            {t("Amigo secreto")}
          </span>
        </h1>
        <p>
          {message ||
            t("Pide tres regalos y descubre a quién vas a sorprender.")}
        </p>
      </div>
    </>
  );
}

function Cover({ person, reveal }) {
  return (
    <>
      <div className="paper-half left">
        <Sheet />
      </div>
      <div className="paper-half right">
        <Sheet />
      </div>
      <div className="paper-front">
        <div className="paper-ribbon" />
        <button
          className="paper-knot"
          aria-label={t("Jalar el lazo")}
          onClick={reveal}
        >
          <Bow />
        </button>
        <div className="paper-hint">
          <h2>{t("{name}, es para ti", { name: person })}</h2>
          <p>{t("Jala el lazo para descubrir a tu amigo secreto.")}</p>
        </div>
      </div>
    </>
  );
}

export default design({ backdrop: Backdrop, invite: Invite, cover: Cover });
