import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { expect, it, vi } from "vitest";
import App from "./App";
import {
  EVENT,
  REFUSED,
  SESSION,
  fakeServer,
  organizerState,
} from "./fake-server";

function open(state, routes = {}) {
  window.history.replaceState({}, "", "/");
  const server = fakeServer({
    session: SESSION,
    "organizer/state": state,
    ...routes,
  });
  render(<App />);
  return server;
}

async function goTo(name) {
  fireEvent.click(await screen.findByRole("button", { name }));
}

function fill(values) {
  for (const [label, value] of Object.entries(values))
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function confirm() {
  const dialog = screen.getByRole("dialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Confirmar" }));
}

it("registers a business and opens its panel", async () => {
  let inside = false;
  const server = open(() => (inside ? organizerState() : REFUSED), {
    "organizer/register": () => {
      inside = true;
      return {};
    },
  });
  await goTo("Registrar mi negocio");
  fill({
    "Nombre del negocio": "Panadería Sol",
    Correo: "duena@example.com",
    Contraseña: "Nieve!Feliz2026",
  });
  fireEvent.click(screen.getByRole("button", { name: "Crear mi evento" }));
  expect(
    await screen.findByRole("heading", { name: "Hola, Panadería Sol" }),
  ).toBeInTheDocument();
  expect(server.sent("organizer/register")).toEqual({
    business: "Panadería Sol",
    email: "duena@example.com",
    password: "Nieve!Feliz2026",
  });
  const call = server.calls.find((c) => c.path === "organizer/register");
  expect(call.headers["X-CSRFToken"]).toBe("token");
});

it("says why the login failed and keeps the form", async () => {
  open(REFUSED, {
    "organizer/login": { http: 400, error: "Los datos no coinciden." },
  });
  await goTo("Ya tengo cuenta");
  fill({ Correo: "duena@example.com", Contraseña: "otra" });
  fireEvent.click(screen.getByRole("button", { name: "Entrar" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Los datos no coinciden.",
  );
  expect(screen.getByLabelText("Correo")).toHaveValue("duena@example.com");
});

it("offers to try again when there is no connection", async () => {
  window.history.replaceState({}, "", "/");
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      throw new TypeError("failed");
    }),
  );
  render(<App />);
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "No pudimos conectar",
  );
  fakeServer({ session: SESSION, "organizer/state": REFUSED });
  await goTo("Volver a intentar");
  expect(
    await screen.findByRole("button", { name: "Registrar mi negocio" }),
  ).toBeInTheDocument();
});

it("shares the invitation link", async () => {
  const writeText = vi.fn(async () => {});
  vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
  open(organizerState());
  const link = `${window.location.origin}/i/codigo123`;
  expect(await screen.findByLabelText("Enlace de invitación")).toHaveValue(
    link,
  );
  await goTo("Copiar enlace");
  expect(writeText).toHaveBeenCalledWith(link);
  expect(await screen.findByRole("status")).toHaveTextContent("copiado");
  expect(
    screen.getByRole("link", { name: "Enviar por WhatsApp" }).href,
  ).toContain(encodeURIComponent(link));
});

it("approves, rejects and resets the PIN of people", async () => {
  const server = open(organizerState(), {
    "organizer/reset-pin": { pin: "739158" },
  });
  await goTo("Participantes");
  const row = screen.getByText("Ana Soto").closest("tr");
  expect(row).toHaveTextContent("EMP-001");
  fireEvent.click(within(row).getByRole("button", { name: "Aprobar" }));
  await waitFor(() =>
    expect(server.sent("organizer/approve")).toEqual({ id: 1, approved: true }),
  );
  fireEvent.click(await within(row).findByRole("button", { name: "Rechazar" }));
  confirm();
  await waitFor(() =>
    expect(server.sent("organizer/reject")).toEqual({ id: 1 }),
  );
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  fireEvent.click(within(row).getByRole("button", { name: "Nueva clave" }));
  confirm();
  expect(await screen.findByRole("status")).toHaveTextContent(
    "Clave temporal de Ana Soto: 739158",
  );
});

it("protects people already in the draw", async () => {
  open(organizerState());
  await goTo("Participantes");
  const row = screen.getByText("Rosa Gil").closest("tr");
  expect(row).toHaveTextContent("En el sorteo");
  expect(
    within(row).getByRole("button", { name: "Retirar aprobación" }),
  ).toBeDisabled();
  expect(within(row).queryByRole("button", { name: "Rechazar" })).toBeNull();
});

it("changes the event and its registration", async () => {
  const server = open(organizerState());
  await goTo("Evento");
  expect(screen.getByLabelText("Moneda")).toHaveValue("PEN");
  fill({ "Nombre del evento": "Navidad del taller", Moneda: "USD" });
  fireEvent.click(screen.getByRole("button", { name: "Guardar datos" }));
  await waitFor(() =>
    expect(server.sent("organizer/settings")).toEqual({
      name: "Navidad del taller",
      exchange_date: "2026-12-23",
      budget: "50.00",
      currency: "USD",
    }),
  );
  await goTo("Cerrar inscripciones");
  confirm();
  await waitFor(() =>
    expect(server.sent("organizer/registration")).toEqual({ open: false }),
  );
});

it("opens registration again without asking", async () => {
  const server = open(
    organizerState({ event: { ...EVENT, registration: "closed", date: null } }),
  );
  await goTo("Evento");
  await goTo("Abrir inscripciones");
  await waitFor(() =>
    expect(server.sent("organizer/registration")).toEqual({ open: true }),
  );
});

const EIGHT_READY = Array.from({ length: 8 }, (_, index) => ({
  id: index + 1,
  name: `Persona ${index + 1}`,
  code: `E${index + 1}`,
  approved: true,
  gift_count: 3,
  drawn: false,
}));

it("asks to pay before drawing and goes to the payment page", async () => {
  const due = { people: 100, amount: "19.00", currency: "PEN" };
  const server = open(
    organizerState({
      roster: EIGHT_READY,
      billing: { people: 25, free: 20, test: true, due, too_big: false },
    }),
    { "organizer/checkout": { url: "#/pago/ref123" } },
  );
  await goTo("Sorteo");
  expect(screen.queryByRole("button", { name: /Previsualizar/ })).toBeNull();
  const pay = screen.getByRole("button", { name: /Pagar S\/\s19.00/ });
  expect(screen.getByText(/pago de prueba/i)).toBeInTheDocument();
  expect(screen.getByText(/Tu grupo tiene 25 personas/)).toBeInTheDocument();
  expect(screen.getByText(/Gratis es hasta 20/)).toBeInTheDocument();
  expect(screen.getByText(/plan Pro cubre hasta 100/)).toBeInTheDocument();
  fireEvent.click(pay);
  await waitFor(() => expect(window.location.hash).toBe("#/pago/ref123"));
  expect(server.sent("organizer/checkout")).toEqual({});
});

it("explains when a group is bigger than every plan", async () => {
  open(
    organizerState({
      roster: EIGHT_READY,
      billing: { people: 101, free: 20, test: true, due: null, too_big: true },
    }),
  );
  await goTo("Sorteo");
  expect(screen.getByRole("link", { name: "Escríbenos" })).toHaveAttribute(
    "href",
    "https://ikoodev.com/?utm_source=amigo-secreto&utm_medium=grupo-grande",
  );
  expect(screen.queryByRole("button", { name: /Previsualizar/ })).toBeNull();
});

it("previews when nothing is owed", async () => {
  const server = open(organizerState({ roster: EIGHT_READY }));
  await goTo("Sorteo");
  fireEvent.click(screen.getByRole("button", { name: /Previsualizar sorteo/ }));
  await waitFor(() =>
    expect(server.sent("organizer/draw-preview")).toEqual({}),
  );
});

it("needs four people ready", async () => {
  open(organizerState({ roster: EIGHT_READY.slice(0, 3) }));
  await goTo("Sorteo");
  expect(
    screen.getByRole("button", { name: /Previsualizar sorteo/ }),
  ).toBeDisabled();
  expect(screen.getByText(/Hay 3 personas listas/)).toBeInTheDocument();
});

it("hides the pairs of the draft, shows them on request and publishes", async () => {
  const server = open(
    organizerState({
      roster: EIGHT_READY,
      draft: [
        {
          giver: { id: 1, name: "Persona 1" },
          receiver: { id: 2, name: "Persona 2" },
        },
      ],
    }),
  );
  await goTo("Sorteo");
  expect(screen.queryByText("Persona 1 → Persona 2")).toBeNull();
  await goTo("Ver parejas");
  expect(screen.getByText("Persona 1 → Persona 2")).toBeInTheDocument();
  await goTo("Publicar sorteo");
  expect(server.sent("organizer/draw-publish")).toBeUndefined();
  confirm();
  await waitFor(() =>
    expect(server.sent("organizer/draw-publish")).toEqual({}),
  );
});

it("adds and removes rules", async () => {
  const rule = {
    id: 9,
    kind: "avoid",
    giver: { id: 1, name: "Persona 1" },
    receiver: { id: 2, name: "Persona 2" },
  };
  const server = open(organizerState({ roster: EIGHT_READY, rules: [rule] }));
  await goTo("Sorteo");
  await goTo(/Quitar regla: Persona 1 y Persona 2/);
  await waitFor(() =>
    expect(server.sent("organizer/remove-rule")).toEqual({ id: 9 }),
  );
  const form = screen.getByRole("form", { name: "Debe regalarle a" });
  for (const [label, name] of [
    ["Quién regala", "Persona 3"],
    ["A quién le regala", "Persona 4"],
  ]) {
    const input = within(form).getByRole("combobox", { name: label });
    fireEvent.focus(input);
    fireEvent.click(await within(form).findByRole("option", { name }));
  }
  fireEvent.click(within(form).getByRole("button", { name: "Agregar regla" }));
  await waitFor(() =>
    expect(server.sent("organizer/add-rule")).toEqual({
      kind: "force",
      giver_id: 3,
      receiver_id: 4,
    }),
  );
});

it("leaves the panel", async () => {
  let inside = true;
  open(() => (inside ? organizerState() : REFUSED), {
    "organizer/logout": () => {
      inside = false;
      return {};
    },
  });
  await goTo("Cerrar sesión");
  expect(
    await screen.findByRole("button", { name: "Registrar mi negocio" }),
  ).toBeInTheDocument();
});

function promises(place) {
  return screen
    .getAllByRole("link", { name: /Ikoodev/ })
    .map((link) => link.href)
    .filter((href) => href.endsWith(`utm_medium=${place}`));
}

it("visitors see that it is free and who makes it", async () => {
  open(REFUSED);
  expect(
    await screen.findByText("Gratis hasta 20 personas."),
  ).toBeInTheDocument();
  expect(promises("entrada")).toEqual([
    "https://ikoodev.com/?utm_source=amigo-secreto&utm_medium=entrada",
  ]);
});

it("the panel presents Ikoodev without sending it any data of the event", async () => {
  open(organizerState());
  await screen.findByRole("heading", { name: "Hola, Panadería Sol" });
  expect(promises("panel")).toHaveLength(1);
  expect(promises("pie")).toHaveLength(1);
  for (const link of screen.getAllByRole("link", { name: /Ikoodev/ })) {
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener");
  }
});

it.each([
  [{ people: 4, due: null }, "Plan gratis · 4 de 20 personas"],
  [{ people: 20, due: null }, "Plan gratis · 20 de 20 personas"],
  [{ people: 21, due: null }, "Plan Pro activo"],
  [
    { people: 21, due: { people: 100, amount: "19.00", currency: "PEN" } },
    "Tu grupo necesita el plan Pro",
  ],
  [{ people: 101, due: null, too_big: true }, "Tu grupo necesita el plan Pro"],
])("the panel says the plan of %o", async (billing, text) => {
  open(
    organizerState({
      billing: { free: 20, test: true, too_big: false, ...billing },
    }),
  );
  expect(await screen.findByText(text)).toBeInTheDocument();
});
