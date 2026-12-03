import { useEffect, useRef, useState } from "react";
import "@fontsource/lilita-one/latin.css";
import "@fontsource/lilita-one/latin-ext.css";
import "@fontsource-variable/nunito";
import { t } from "../i18n";
import { calm, design } from "./scenes";
import "./machine.css";

/** Where each gift of the pile is: x, y, size, box, ribbon, turn. */
const PILE = [
  [52, 232, 1, "#ff6b4a", "#ffd84d", -12],
  [118, 244, 1.05, "#46e8b8", "#5a2be0", 6],
  [262, 240, 1.05, "#ffd84d", "#ff4f9a", -8],
  [318, 230, 1, "#ff4f9a", "#fff", 14],
  [86, 196, 0.9, "#ffd84d", "#ff6b4a", 18],
  [290, 192, 0.9, "#46e8b8", "#ff6b4a", -16],
  [152, 206, 0.9, "#ff4f9a", "#ffd84d", -6],
  [226, 206, 0.88, "#5cc8ff", "#fff", 10],
];
const PRIZE = [187, 178, 1.02, "#ff6b4a", "#fff", 0];
const BULBS = Array.from({ length: 13 }, (_, at) => at);

function Box({ place: [x, y, size, box, ribbon, turn] }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${size})`}>
      <rect x="-30" y="-24" width="60" height="50" rx="5" fill={box} />
      <rect x="-34" y="-34" width="68" height="16" rx="4" fill={box} />
      <rect x="-34" y="-20" width="68" height="4" fill="rgb(20 5 70 / 18%)" />
      <rect x="-7" y="-34" width="14" height="60" fill={ribbon} />
      <path
        d="M0-34c-22 0-28-18-15-20 9-1 15 20 15 20zm0 0c22 0 28-18 15-20-9-1-15 20-15 20z"
        fill="none"
        stroke={ribbon}
        strokeWidth="7"
      />
    </g>
  );
}

function Claw() {
  return (
    <g className="machine-claw">
      <rect x="182" y="-400" width="10" height="440" fill="#cfd6ff" />
      <rect x="164" y="34" width="46" height="26" rx="8" fill="#ffd84d" />
      <path
        className="machine-finger left"
        d="M170 58c-26 12-30 34-20 58l16-6c-6-18-2-30 14-40z"
        fill="#eef0ff"
      />
      <path
        className="machine-finger right"
        d="M204 58c26 12 30 34 20 58l-16-6c6-18 2-30-14-40z"
        fill="#eef0ff"
      />
    </g>
  );
}

const Bulbs = () => (
  <div className="machine-bulbs" aria-hidden="true">
    {BULBS.map((at) => (
      <i key={at} style={{ animationDelay: `${(at % 3) * 0.25}s` }} />
    ))}
  </div>
);

function Cabinet({ label, as: Title }) {
  const title = t("Amigo secreto");
  return (
    <div className="machine-cabinet">
      <div className="machine-sign">
        <Bulbs />
        <Title>
          <span className="machine-label">{label}</span>{" "}
          <span className="machine-title" style={{ "--letters": title.length }}>
            {title}
          </span>
        </Title>
        <Bulbs />
      </div>
      <svg
        className="machine-window"
        viewBox="0 0 374 286"
        preserveAspectRatio="xMidYMax slice"
        aria-hidden="true"
      >
        <rect x="-400" y="-400" width="1200" height="700" fill="#2a0f8f" />
        <g className="machine-prize">
          <Box place={PRIZE} />
        </g>
        {PILE.map((place) => (
          <Box key={place.join()} place={place} />
        ))}
        <Claw />
      </svg>
    </div>
  );
}

const Backdrop = () => null;

function Invite({ business, message }) {
  return (
    <div className="machine-scene">
      <Cabinet as="h1" label={t("{business} te invita", { business })} />
      <p className="machine-message">
        {message ||
          t("Pide tres regalos y juega para descubrir a quién sorprenderás.")}
      </p>
    </div>
  );
}

/** When the claw starts to rise, and when it arrives. */
const RISE = 1250;
const ARRIVE = 2350;

function Cover({ person, reveal }) {
  const [step, setStep] = useState("");
  const timers = useRef([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  function play() {
    if (step) return;
    if (calm()) {
      reveal();
      return;
    }
    setStep("is-down");
    timers.current = [
      setTimeout(() => setStep("is-up"), RISE),
      setTimeout(reveal, ARRIVE),
    ];
  }
  return (
    <div className={`machine-scene machine-play ${step}`}>
      <Cabinet as="h2" label={t("{name}, te toca jugar", { name: person })} />
      <div className="machine-panel">
        <div>
          <h2>{t("Atrapa tu regalo")}</h2>
          <p>{t("Dentro está el nombre de tu amigo secreto.")}</p>
        </div>
        <button onClick={play}>{t("Jugar")}</button>
      </div>
    </div>
  );
}

export default design({ backdrop: Backdrop, invite: Invite, cover: Cover });
