import { CheckCircle2, CreditCard, TriangleAlert } from "lucide-react";
import { request } from "./api";
import { Brand, Button, money } from "./shared";
import { Frame } from "./Layout";
import useServer from "./useServer";
import { t } from "./i18n";

const results = () => ({
  paid: [t("Pago aprobado"), t("Ya puedes sortear."), CheckCircle2],
  rejected: [
    t("Pago rechazado"),
    t("No se activó nada. Vuelve al panel para intentarlo otra vez."),
    TriangleAlert,
  ],
  cancelled: [
    t("Este pago ya no está vigente"),
    t("Cambió el número de personas. Vuelve al panel para empezar otro."),
    TriangleAlert,
  ],
});

function Result({ status }) {
  const [title, text, Icon] = results()[status];
  return (
    <>
      <span className="empty-icon">
        <Icon size={30} />
      </span>
      <h1>{title}</h1>
      <p>{text}</p>
    </>
  );
}

function Pending({ order, reference, act, busy }) {
  const settle = (approved) =>
    act("organizer/test-payment", { reference, approved });
  return (
    <>
      <span className="empty-icon">
        <CreditCard size={30} />
      </span>
      <h1>{money(order.amount, order.currency)}</h1>
      <p>{`${order.event} · ${order.business}`}</p>
      <p>
        {t("Sorteo para hasta {people} personas.", { people: order.people })}
      </p>
      <p className="test-banner">
        <strong>{t("PAGO DE PRUEBA.")}</strong>{" "}
        {t("No se cobra dinero. Elige qué quieres probar.")}
      </p>
      <div className="button-row">
        <Button disabled={busy} onClick={() => settle(true)}>
          {t("Aprobar pago")}
        </Button>
        <Button secondary disabled={busy} onClick={() => settle(false)}>
          {t("Rechazar pago")}
        </Button>
      </div>
    </>
  );
}

export default function Payment({ reference }) {
  const server = useServer(async () => {
    const query = new URLSearchParams({ reference });
    const order = await request(`organizer/order?${query}`);
    return { order, theme: order.theme };
  });
  return (
    <>
      <Frame server={server}>
        {({ order }) => (
          <main className="payment-page" id="main">
            <Brand />
            <section className="card payment-card">
              {order.status === "pending" ? (
                <Pending
                  order={order}
                  reference={reference}
                  act={server.act}
                  busy={server.busy}
                />
              ) : (
                <Result status={order.status} />
              )}
            </section>
          </main>
        )}
      </Frame>
      <p className="payment-back">
        <a href="/">{t("Volver al panel")}</a>
      </p>
    </>
  );
}
