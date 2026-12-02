import { ArrowUpRight } from "lucide-react";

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
      {"Hecho por "}
      <IkoodevLink place={place}>Ikoodev</IkoodevLink>
      {" · Desarrollo de software a medida"}
    </span>
  );
}

export function Promo({ place }) {
  return (
    <aside className="card promo">
      <div>
        <h2>¿Tu negocio necesita su propio sistema?</h2>
        <p>
          Este amigo secreto lo hizo Ikoodev. También desarrollamos software a
          medida.
        </p>
      </div>
      <IkoodevLink place={place} className="button">
        Conocer Ikoodev <ArrowUpRight size={17} aria-hidden="true" />
      </IkoodevLink>
    </aside>
  );
}
