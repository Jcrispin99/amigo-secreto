import { useId } from "react";
import "@fontsource/caprasimo/latin.css";
import "@fontsource/caprasimo/latin-ext.css";
import "@fontsource/gochi-hand/latin.css";
import "@fontsource-variable/karla";
import { t } from "../i18n";
import { design, letters } from "./scenes";
import "./mail.css";

function Clouds() {
  const id = useId();
  return (
    <svg className="mail-sky" aria-hidden="true">
      <pattern
        id={id}
        x="-310"
        width="620"
        height="844"
        patternUnits="userSpaceOnUse"
      >
        <path
          d="M95 92h130a24 24 0 0 0-30-34 38 38 0 0 0-70-6 30 30 0 0 0-30 40zM385 498h150a26 26 0 0 0-34-34 40 40 0 0 0-74-4 26 26 0 0 0-42 38zM85 720h120a22 22 0 0 0-28-30 34 34 0 0 0-62-4 26 26 0 0 0-30 34z"
          fill="#fff"
          opacity=".85"
        />
      </pattern>
      <svg x="50%" overflow="visible">
        <rect x="-2600" width="5200" height="100%" fill={`url(#${id})`} />
      </svg>
    </svg>
  );
}

function Stamp() {
  return (
    <svg className="mail-stamp" viewBox="0 0 96 112" aria-hidden="true">
      <rect width="96" height="112" fill="#fff" />
      <rect x="8" y="8" width="80" height="96" fill="#1fa971" />
      <rect x="24" y="52" width="48" height="40" fill="#ffd24a" />
      <rect x="20" y="44" width="56" height="14" fill="#ffe28a" />
      <rect x="43" y="44" width="10" height="48" fill="#e23d3d" />
      <path
        d="M48 44c-20 0-26-16-15-18 8-1 15 18 15 18zm0 0c20 0 26-16 15-18-8-1-15 18-15 18z"
        fill="none"
        stroke="#e23d3d"
        strokeWidth="5"
      />
    </svg>
  );
}

function Postmark() {
  return (
    <svg className="mail-mark" viewBox="0 0 120 112" aria-hidden="true">
      <g fill="none" stroke="#16264f" strokeWidth="2.5" opacity=".75">
        <circle cx="46" cy="56" r="40" />
        <circle cx="46" cy="56" r="27" />
        <path d="M84 40q8-8 16 0t16 0M86 56q8-8 16 0t16 0M84 72q8-8 16 0t16 0" />
        <path d="M46 38l5 12 13 1-10 8 3 13-11-7-11 7 3-13-10-8 13-1z" />
      </g>
    </svg>
  );
}

function Seal() {
  return (
    <svg width="108" height="108" viewBox="0 0 108 108" aria-hidden="true">
      <path
        d="M54 6c12 0 14 8 24 12s18 4 20 16-6 14-4 24-2 20-12 24-12 14-24 16-18-6-28-6-20-2-22-14 4-16 2-26-6-18 2-28 16-6 24-12 10-6 18-6z"
        fill="#c92a2a"
      />
      <circle
        cx="54"
        cy="53"
        r="31"
        fill="none"
        stroke="#8f1616"
        strokeWidth="4"
      />
      <path
        d="M36 50h36v24H36zM32 42h44v10H32zM54 42v32M54 42c-14 0-18-12-10-13 6-1 10 13 10 13zm0 0c14 0 18-12 10-13-6-1-10 13-10 13z"
        fill="none"
        stroke="#ffd9d9"
        strokeWidth="4"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const Backdrop = () => <Clouds />;

function Invite({ business, message }) {
  return (
    <>
      <Clouds />
      <div className="mail-envelope">
        <div className="mail-front">
          <p className="mail-from">{t("De: {business}", { business })}</p>
          <Stamp />
          <Postmark />
          <p className="mail-to">{t("Para: ti, en tu puesto de trabajo")}</p>
        </div>
      </div>
      <div className="mail-copy">
        <h1 style={letters(t("Tienes un amigo secreto"))}>
          {t("Tienes un amigo secreto")}
        </h1>
        <p>
          {message ||
            t("Pide tres regalos y te llegará una carta con su nombre.")}
        </p>
      </div>
    </>
  );
}

function Cover({ person, reveal }) {
  return (
    <>
      <Clouds />
      <div className="mail-ask">
        <h2>{t("{name}, te llegó una carta", { name: person })}</h2>
        <p>{t("Rompe el sello para leerla. Solo tú puedes verla.")}</p>
      </div>
      <div className="mail-back" />
      <div className="mail-pocket" />
      <div className="mail-flap" />
      <button
        className="mail-seal"
        aria-label={t("Romper el sello")}
        onClick={reveal}
      >
        <Seal />
      </button>
    </>
  );
}

export default design({ backdrop: Backdrop, invite: Invite, cover: Cover });
