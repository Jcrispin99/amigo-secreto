import { useEffect, useRef, useState } from "react";
import { letters } from "./designs/scenes";
import { GuestFoot, Scene } from "./Guest";
import { GiftLinks, dateLabel, money } from "./shared";
import { t } from "./i18n";

function Recipient({ recipient, event, hidden, title }) {
  const { name, gifts } = recipient;
  return (
    <article className="recipient" inert={hidden}>
      <p className="recipient-lead">{t("Te toca sorprender a")}</p>
      <h1
        className="recipient-name"
        style={letters(name)}
        tabIndex={-1}
        ref={title}
      >
        {name}
      </h1>
      <p className="recipient-note">
        {t("Elige una de sus tres ideas y guarda el secreto.")}
      </p>
      <GiftLinks gifts={gifts} currency={event.currency} />
      <dl className="facts">
        <div>
          <dt>{t("Presupuesto")}</dt>
          <dd>{money(event.budget, event.currency)}</dd>
        </div>
        <div>
          <dt>{t("Entrega")}</dt>
          <dd>{dateLabel(event.date)}</dd>
        </div>
      </dl>
    </article>
  );
}

const CLASSES = { covered: "is-covered", opening: "is-open", shown: "" };

/** The card of the secret friend, under a cover until the person plays. `seen` is where this device remembers it. */
export default function Reveal({ recipient, event, name, seen }) {
  const [step, setStep] = useState(() =>
    seen && localStorage.getItem(seen) ? "shown" : "covered",
  );
  const title = useRef(null);
  const now = event.reveal === "direct" ? "shown" : step;
  useEffect(() => {
    if (now === "opening") title.current.focus({ preventScroll: true });
  }, [now]);
  function reveal() {
    if (seen) localStorage.setItem(seen, "yes");
    setStep("opening");
  }
  return (
    <section className={`reveal ${CLASSES[now]}`}>
      <Recipient
        recipient={recipient}
        event={event}
        hidden={now === "covered"}
        title={title}
      />
      {now !== "covered" && <GuestFoot place="pie" />}
      {now !== "shown" && (
        <Scene theme={event.theme} name="cover" person={name} reveal={reveal} />
      )}
    </section>
  );
}
