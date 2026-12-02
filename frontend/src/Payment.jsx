import { CheckCircle2, CreditCard, TriangleAlert } from "lucide-react";
import { request } from "./api";
import { Brand, Button, money } from "./shared";
import { Frame } from "./Layout";
import useServer from "./useServer";

const RESULTS = {
  paid: ["Pago aprobado", "Ya puedes sortear.", CheckCircle2],
  rejected: [
    "Pago rechazado",
    "No se activó nada. Vuelve al panel para intentarlo otra vez.",
    TriangleAlert,
  ],
  cancelled: [
    "Este pago ya no está vigente",
    "Cambió el número de personas. Vuelve al panel para empezar otro.",
    TriangleAlert,
  ],
};

function Result({ status }) {
  const [title, text, Icon] = RESULTS[status];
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
      <p>{`Sorteo para hasta ${order.people} personas.`}</p>
      <p className="test-banner">
        <strong>PAGO DE PRUEBA.</strong> No se cobra dinero. Elige qué quieres
        probar.
      </p>
      <div className="button-row">
        <Button disabled={busy} onClick={() => settle(true)}>
          Aprobar pago
        </Button>
        <Button secondary disabled={busy} onClick={() => settle(false)}>
          Rechazar pago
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
        <a href="/">Volver al panel</a>
      </p>
    </>
  );
}
