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
      {eyebrow && <span className="eyebrow">{eyebrow}</span>}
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
          <span className="gift-icon" aria-hidden="true" />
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

/** Two gifts and a tree. */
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
      <g transform="rotate(-9 235 160)">
        <path d="M288 45l-50 91h29l-43 70h130l-44-70h29z" fill="#42725b" />
        <path d="M288 80v155" stroke="#1f4e3c" strokeWidth="4" />
        <path
          d="M260 138l28 15 25-25m-55 53l30 17 40-23"
          fill="none"
          stroke="#b0be8e"
          strokeWidth="3"
        />
        <path
          d="M280 39l7-15 7 15 16 2-12 11 3 16-14-8-14 8 3-16-12-11z"
          fill="#b6854d"
        />
      </g>
      <g transform="rotate(7 245 232)">
        <rect x="187" y="186" width="118" height="99" rx="5" fill="#c47857" />
        <rect x="180" y="178" width="132" height="23" rx="4" fill="#d98b67" />
        <path d="M237 180v105" stroke="#f8dbb3" strokeWidth="18" />
        <path
          d="M245 179c-63-3-57-54-31-37 14 9 31 37 31 37zm0 0c48-6 56-45 30-38-17 4-30 38-30 38z"
          fill="none"
          stroke="#f8dbb3"
          strokeWidth="9"
          strokeLinejoin="round"
        />
      </g>
      <g transform="rotate(-7 133 237)">
        <rect x="66" y="196" width="125" height="94" rx="5" fill="#225442" />
        <rect x="60" y="185" width="137" height="25" rx="4" fill="#32634f" />
        <path d="M124 187v103" stroke="#e7bc76" strokeWidth="19" />
        <path
          d="M133 187c-65 0-67-49-39-40 16 5 39 40 39 40zm0 0c58-4 59-48 34-37-17 7-34 37-34 37z"
          fill="none"
          stroke="#e7bc76"
          strokeWidth="9"
          strokeLinejoin="round"
        />
      </g>
      <g fill="#b6854d">
        <path d="M87 58l4 13 13 4-13 4-4 13-4-13-13-4 13-4zM372 175l3 10 10 3-10 3-3 10-3-10-10-3 10-3zM150 89l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" />
        <circle cx="56" cy="139" r="3" />
        <circle cx="344" cy="224" r="3" />
        <circle cx="132" cy="36" r="3" />
      </g>
    </svg>
  );
}
