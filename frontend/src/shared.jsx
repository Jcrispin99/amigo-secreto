import { ArrowUpRight, Check, Gift, Sparkles } from "lucide-react";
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

/** A button that is only an icon. */
export function RoundButton({ icon: Icon, label, ...props }) {
  return (
    <button
      className="round-button"
      aria-label={label}
      title={label}
      {...props}
    >
      <Icon size={19} aria-hidden="true" />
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

export function PageTitle({ title, children }) {
  return (
    <div className="page-title">
      <h1>{title}</h1>
      <p>{children}</p>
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
