import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  Gift,
  Sparkles,
} from "lucide-react";
import { locale, t } from "./i18n";

export function Brand() {
  return (
    <div className="brand">
      <span className="brand-icon">
        <Gift size={23} />
      </span>
      <span>
        {t("amigo secreto")}
        <span className="brand-dot">.</span>
        <small>{t("POR IKOODEV")}</small>
      </span>
    </div>
  );
}

/** An amount with the symbol of its currency. */
export function money(amount, currency) {
  return new Intl.NumberFormat(locale(), {
    style: "currency",
    currency,
  }).format(amount);
}

export function dateLabel(date) {
  if (!date) return t("Por confirmar");
  return new Intl.DateTimeFormat(locale(), {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(new Date(`${date}T12:00:00Z`));
}

/** Six numbers, hidden while they are typed. */
export function PinField({ label, name, isNew = false }) {
  return (
    <Field
      label={label}
      name={name}
      type="password"
      inputMode="numeric"
      autoComplete={isNew ? "new-password" : "current-password"}
      pattern="[0-9]{6}"
      title={t("6 números")}
      maxLength={6}
      required
    />
  );
}

export function Field({ label, ...props }) {
  return (
    <label className="field">
      <span>{label}</span>
      <input {...props} />
    </label>
  );
}

export function Button({
  children,
  secondary = false,
  className = "",
  ...props
}) {
  return (
    <button
      className={`${secondary ? "button secondary" : "button"} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function Empty({ title, children, icon: Icon = Sparkles }) {
  return (
    <div className="empty">
      <span className="empty-icon">
        <Icon size={30} />
      </span>
      <h3>{title}</h3>
      <p>{children}</p>
    </div>
  );
}

export function PageTitle({ eyebrow, title, children }) {
  return (
    <div className="page-title">
      <span className="eyebrow">{eyebrow}</span>
      <h1>{title}</h1>
      <p>{children}</p>
    </div>
  );
}

export function Step({ number, title, children, done }) {
  return (
    <div className={`step ${done ? "done" : ""}`}>
      <span className="step-number">
        {done ? <CheckCircle2 size={19} /> : number}
      </span>
      <div>
        <h3>{title}</h3>
        <p>{children}</p>
      </div>
    </div>
  );
}

export function Badge({ children, muted = false }) {
  return <span className={`badge ${muted ? "muted" : ""}`}>{children}</span>;
}

export function GiftLinks({ gifts, currency }) {
  return (
    <div className="gift-links">
      {gifts.map((gift, index) => (
        <article className="gift-link" key={index}>
          <span className="number">0{index + 1}</span>
          {gift.image && (
            <img
              className="gift-thumb"
              src={gift.image}
              alt={t("Imagen de {title}", { title: gift.title })}
              loading="lazy"
            />
          )}
          <div>
            <h3>{gift.title}</h3>
            <p>{gift.description || t("Un detalle elegido con ilusión.")}</p>
            {gift.price && (
              <strong className="gift-price">
                {money(gift.price, currency)}
              </strong>
            )}
          </div>
          {gift.url && (
            <a
              href={gift.url}
              target="_blank"
              rel="noopener noreferrer"
              className="external"
              aria-label={t("Ver {title}", { title: gift.title })}
            >
              <ArrowUpRight size={20} />
            </a>
          )}
        </article>
      ))}
    </div>
  );
}

export function Confirmation({ dialog, busy, close, confirm }) {
  if (!dialog) return null;
  return (
    <div
      className="modal-backdrop"
      onKeyDown={(e) => {
        if (e.key === "Escape" && !busy) close();
      }}
    >
      <section
        className="modal card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
      >
        <span className="empty-icon">
          <Check />
        </span>
        <h2 id="confirm-title">{dialog.title}</h2>
        <p>{dialog.message}</p>
        <div className="button-row">
          <Button secondary disabled={busy} onClick={close} autoFocus>
            {t("Cancelar")}
          </Button>
          <Button disabled={busy} onClick={confirm}>
            {busy ? t("Procesando…") : t("Confirmar")}
          </Button>
        </div>
      </section>
    </div>
  );
}

/** Two gifts and the drawing of the design: the colours and which drawing is seen come from the CSS. */
export function GiftArt() {
  return (
    <svg className="gift-art" viewBox="0 0 400 330" aria-hidden="true">
      <ellipse
        cx="214"
        cy="290"
        rx="156"
        ry="16"
        fill="var(--primary)"
        opacity=".08"
      />
      <g className="art-tree" transform="rotate(-9 235 160)">
        <path d="M288 45l-50 91h29l-43 70h130l-44-70h29z" fill="var(--scene)" />
        <path d="M288 80v155" stroke="var(--scene-2)" strokeWidth="4" />
        <path
          d="M260 138l28 15 25-25m-55 53l30 17 40-23"
          fill="none"
          stroke="var(--scene-3)"
          strokeWidth="3"
        />
        <path
          d="M280 39l7-15 7 15 16 2-12 11 3 16-14-8-14 8 3-16-12-11z"
          fill="var(--sparkle)"
        />
      </g>
      <g className="art-snowman">
        <circle cx="262" cy="170" r="56" fill="var(--scene)" />
        <circle cx="262" cy="92" r="38" fill="var(--scene)" />
        <path
          d="M226 116c22 14 50 14 72 0l4 14c-26 14-54 14-80 0z"
          fill="var(--scene-3)"
        />
        <path d="M262 94l26 7-26 6z" fill="var(--scene-3)" />
        <g fill="var(--scene-2)">
          <circle cx="249" cy="84" r="4" />
          <circle cx="275" cy="84" r="4" />
          <circle cx="262" cy="152" r="4" />
          <circle cx="262" cy="170" r="4" />
          <path d="M240 30h44v26h14v8h-72v-8h14z" />
        </g>
      </g>
      <g className="art-balloons">
        <path
          d="M222 128c-4 40 18 50 14 90M286 104c0 50-22 70-18 112M330 144c-4 40-36 46-40 76"
          fill="none"
          stroke="var(--line-strong)"
          strokeWidth="2"
        />
        <ellipse cx="222" cy="92" rx="30" ry="37" fill="var(--scene)" />
        <ellipse cx="286" cy="66" rx="32" ry="39" fill="var(--scene-2)" />
        <ellipse cx="332" cy="110" rx="28" ry="35" fill="var(--scene-3)" />
      </g>
      <g className="art-hearts">
        <path
          d="M262 186c-60-40-74-70-60-96 14-24 48-20 60 8 12-28 46-32 60-8 14 26 0 56-60 96z"
          fill="var(--scene)"
        />
        <path
          d="M340 92c-24-16-30-28-24-39 6-10 19-8 24 3 5-11 18-13 24-3 6 11 0 23-24 39zM196 66c-18-12-22-21-18-29 4-8 14-6 18 2 4-8 14-10 18-2 4 8 0 17-18 29z"
          fill="var(--scene-2)"
        />
      </g>
      <g className="art-moon">
        <path
          d="M298 34a70 70 0 1 0 44 118a58 58 0 1 1-44-118z"
          fill="var(--scene)"
        />
        <path
          d="M216 52l5 13 13 5-13 5-5 13-5-13-13-5 13-5zM330 70l4 10 10 4-10 4-4 10-4-10-10-4 10-4z"
          fill="var(--scene-2)"
        />
      </g>
      <g transform="rotate(7 245 232)">
        <rect
          x="187"
          y="186"
          width="118"
          height="99"
          rx="5"
          fill="var(--box-1)"
        />
        <rect
          x="180"
          y="178"
          width="132"
          height="23"
          rx="4"
          fill="var(--box-1-lid)"
        />
        <path d="M237 180v105" stroke="var(--ribbon-1)" strokeWidth="18" />
        <path
          d="M245 179c-63-3-57-54-31-37 14 9 31 37 31 37zm0 0c48-6 56-45 30-38-17 4-30 38-30 38z"
          fill="none"
          stroke="var(--ribbon-1)"
          strokeWidth="9"
          strokeLinejoin="round"
        />
      </g>
      <g transform="rotate(-7 133 237)">
        <rect
          x="66"
          y="196"
          width="125"
          height="94"
          rx="5"
          fill="var(--box-2)"
        />
        <rect
          x="60"
          y="185"
          width="137"
          height="25"
          rx="4"
          fill="var(--box-2-lid)"
        />
        <path d="M124 187v103" stroke="var(--ribbon-2)" strokeWidth="19" />
        <path
          d="M133 187c-65 0-67-49-39-40 16 5 39 40 39 40zm0 0c58-4 59-48 34-37-17 7-34 37-34 37z"
          fill="none"
          stroke="var(--ribbon-2)"
          strokeWidth="9"
          strokeLinejoin="round"
        />
      </g>
      <g fill="var(--sparkle)">
        <path d="M87 58l4 13 13 4-13 4-4 13-4-13-13-4 13-4zM372 175l3 10 10 3-10 3-3 10-3-10-10-3 10-3zM150 89l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" />
        <circle cx="56" cy="139" r="3" />
        <circle cx="344" cy="224" r="3" />
        <circle cx="132" cy="36" r="3" />
      </g>
    </svg>
  );
}
