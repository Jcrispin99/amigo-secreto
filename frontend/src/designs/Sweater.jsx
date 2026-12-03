import { useId } from "react";
import "@fontsource/jersey-25/latin.css";
import "@fontsource/jersey-25/latin-ext.css";
import "@fontsource-variable/rubik";
import { t } from "../i18n";
import { design } from "./scenes";
import { STITCH, WIDTH, knitted } from "./knit";
import "./sweater.css";

const YARN = ["#c5192d", "#ffffff", "#0c6b45", "#ffc53d"];

/** The pattern repeats to both sides, with its middle in the middle of the screen. */
function Knit({ words = [] }) {
  const id = useId();
  const { height, paths } = knitted(words);
  return (
    <svg className="sweater-knit" aria-hidden="true">
      <pattern
        id={id}
        x={-WIDTH / 2}
        width={WIDTH}
        height={height}
        patternUnits="userSpaceOnUse"
      >
        <rect width={WIDTH} height={height} fill={YARN[0]} />
        {paths.map(({ color, d }) => (
          <path key={color} d={d} fill={YARN[color]} />
        ))}
      </pattern>
      <pattern
        id={`${id}stitch`}
        width={STITCH}
        height={STITCH}
        patternUnits="userSpaceOnUse"
      >
        <path
          d="M0 0L6.5 6.5 13 0"
          fill="none"
          stroke="#000"
          strokeOpacity=".26"
          strokeWidth="2.4"
        />
        <path
          d="M0 2.6L6.5 9.1 13 2.6"
          fill="none"
          stroke="#fff"
          strokeOpacity=".13"
          strokeWidth="2"
        />
        <path d="M6.5 6v8" stroke="#000" strokeOpacity=".2" strokeWidth="1.4" />
      </pattern>
      <svg x="50%" overflow="visible">
        <rect x="-2600" width="5200" height="100%" fill={`url(#${id})`} />
      </svg>
      <rect width="100%" height="100%" fill={`url(#${id}stitch)`} />
    </svg>
  );
}

const Backdrop = () => <Knit />;

function Invite({ business, message }) {
  return (
    <>
      <Knit words={t("Amigo secreto").toUpperCase().split(" ")} />
      <div className="sweater-label">
        <h1>{t("{business} te invita", { business })}</h1>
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
      <div className="sweater-wool">
        <Knit />
      </div>
      <div className="sweater-ask">
        <h2>{t("{name}, jala el hilo", { name: person })}</h2>
        <p>{t("Tu amigo secreto está debajo del suéter.")}</p>
        <button onClick={reveal}>{t("Jalar el hilo")}</button>
      </div>
    </>
  );
}

export default design({ backdrop: Backdrop, invite: Invite, cover: Cover });
