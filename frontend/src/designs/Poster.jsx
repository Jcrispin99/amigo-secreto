import { useEffect, useRef } from "react";
import "@fontsource/barlow-condensed/latin-500.css";
import "@fontsource/barlow-condensed/latin-ext-500.css";
import "@fontsource/barlow-condensed/latin-700.css";
import "@fontsource/barlow-condensed/latin-ext-700.css";
import "@fontsource/barlow-condensed/latin-800.css";
import "@fontsource/barlow-condensed/latin-ext-800.css";
import "@fontsource/chango/latin.css";
import "@fontsource/chango/latin-ext.css";
import { t } from "../i18n";
import { design, letters } from "./scenes";
import "./poster.css";

const NEON = ["#ffea00", "#00e5ff", "#39ff5a", "#ff7a00"];
const FONT = "54px Chango, sans-serif";
/** How far a finger travels, in pixels, before everything is shown. */
const ENOUGH = 2600;

const Backdrop = () => <div className="poster-rays" />;

function Invite({ business, message }) {
  const words = t("Amigo secreto").split(" ");
  return (
    <>
      <div className="poster-rays poster-sun" />
      <div className="poster-words">
        <h1>
          <span className="poster-business">
            {t("{business} presenta", { business })}
          </span>{" "}
          {words.map((word, at) => (
            <span
              key={word}
              className={at ? "poster-second" : "poster-first"}
              style={letters(word)}
            >
              {word}{" "}
            </span>
          ))}
        </h1>
        <p>
          {message ||
            t("Pide tres regalos y descubre a quién vas a sorprender.")}
        </p>
      </div>
    </>
  );
}

function paint(canvas) {
  const { offsetWidth: width, offsetHeight: height } = canvas;
  const sharp = window.devicePixelRatio || 1;
  Object.assign(canvas, { width: width * sharp, height: height * sharp });
  const pen = canvas.getContext("2d");
  if (!pen) return;
  pen.scale(sharp, sharp);
  pen.fillStyle = "#ff2e93";
  pen.fillRect(0, 0, width, height);
  for (let y = 0; y < height / 42; y++)
    for (let x = 0; x < width / 38; x++) {
      pen.fillStyle = NEON[(x + y * 2) % NEON.length];
      pen.beginPath();
      pen.arc(20 + x * 38 + (y % 2) * 19, 22 + y * 42, 8, 0, 7);
      pen.fill();
    }
  const top = height * 0.33;
  pen.fillStyle = "#17062b";
  pen.fillRect(width * 0.09, top, width * 0.82, 130);
  const write = () => {
    pen.globalCompositeOperation = "source-over";
    pen.textAlign = "center";
    pen.fillStyle = NEON[0];
    pen.font = FONT;
    pen.fillText(t("¿Quién es?"), width / 2, top + 84, width * 0.74);
    pen.globalCompositeOperation = "destination-out";
  };
  const fonts = document.fonts;
  if (fonts) fonts.load(FONT).then(write, write);
  else write();
  Object.assign(pen, {
    globalCompositeOperation: "destination-out",
    lineWidth: 58,
    lineCap: "round",
    lineJoin: "round",
  });
}

/** The paint over the name: rubbing takes it off. */
function Paint({ reveal }) {
  const canvas = useRef(null);
  const finger = useRef({ rubbed: 0, last: null });
  useEffect(() => paint(canvas.current), []);
  function rub(event) {
    const { left, top, width } = event.currentTarget.getBoundingClientRect();
    const here = { x: event.clientX - left, y: event.clientY - top };
    const { last } = finger.current;
    finger.current.last = here;
    if (!last) return;
    const zoom = event.currentTarget.offsetWidth / width;
    const pen = event.currentTarget.getContext("2d");
    pen.beginPath();
    pen.moveTo(last.x * zoom, last.y * zoom);
    pen.lineTo(here.x * zoom, here.y * zoom);
    pen.stroke();
    finger.current.rubbed += Math.hypot(here.x - last.x, here.y - last.y);
    if (finger.current.rubbed > ENOUGH) reveal();
  }
  const lift = () => {
    finger.current.last = null;
  };
  return (
    <canvas
      ref={canvas}
      onPointerMove={rub}
      onPointerLeave={lift}
      aria-hidden="true"
    />
  );
}

function Cover({ person, reveal }) {
  return (
    <>
      <div className="poster-paint">
        <Paint reveal={reveal} />
      </div>
      <div className="poster-help">
        <p>
          {t("{name}, raspa con el dedo para descubrirlo", { name: person })}
        </p>
        <button onClick={reveal}>{t("Mostrar todo")}</button>
      </div>
    </>
  );
}

export default design({ backdrop: Backdrop, invite: Invite, cover: Cover });
