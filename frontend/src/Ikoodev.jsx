import { ArrowUpRight } from "lucide-react";
import { t } from "./i18n";

/** `place` says where the visitor came from. Nothing about the event or the person is sent. */
export function IkoodevLink({ place, children, className }) {
  return (
    <a
      className={className}
      href={`https://ikoodev.com/?utm_source=amigo-secreto&utm_medium=${place}`}
      target="_blank"
      rel="noopener"
    >
      {children}
    </a>
  );
}

export function MadeBy({ place }) {
  return (
    <span className="made-by">
      {t("Hecho por")} <IkoodevLink place={place}>Ikoodev</IkoodevLink>
      {" · "}
      {t("Desarrollo de software a medida")}
    </span>
  );
}

export function Promo({ place }) {
  return (
    <aside className="card promo">
      <div>
        <h2>{t("¿Tu negocio necesita su propio sistema?")}</h2>
        <p>
          {t(
            "Este amigo secreto lo hizo Ikoodev. También desarrollamos software a medida.",
          )}
        </p>
      </div>
      <IkoodevLink place={place} className="button">
        {t("Conocer Ikoodev")} <ArrowUpRight size={17} aria-hidden="true" />
      </IkoodevLink>
    </aside>
  );
}
