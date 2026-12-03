import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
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

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** Someone who prefers less movement does not wait for the wheel. */
const calm = () =>
  vi.stubGlobal("matchMedia", (query) => ({ matches: /reduce/.test(query) }));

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
  await goTo("Equipo");
  const row = screen.getByText("Ana Soto").closest("li");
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

it("takes an approval back", async () => {
  const server = open(organizerState());
  await goTo("Equipo");
  const row = screen.getByText("Luis Paz").closest("li");
  expect(within(row).queryByRole("button", { name: "Rechazar" })).toBeNull();
  fireEvent.click(
    within(row).getByRole("button", { name: "Retirar aprobación" }),
  );
  await waitFor(() =>
    expect(server.sent("organizer/approve")).toEqual({
      id: 2,
      approved: false,
    }),
  );
  expect(await screen.findByRole("status")).toHaveTextContent("retirada");
});

it("protects people already in the draw", async () => {
  open(organizerState());
  await goTo("Equipo");
  const row = screen.getByText("Rosa Gil").closest("li");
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
  expect(screen.getByRole("link", { name: /^Escríbenos/ })).toHaveAttribute(
    "href",
    "https://ikoodev.com/?utm_source=amigo-secreto&utm_medium=grupo-grande",
  );
  expect(screen.queryByRole("button", { name: /Previsualizar/ })).toBeNull();
});

it("previews when nothing is owed", async () => {
  calm();
  const server = open(organizerState({ roster: EIGHT_READY }));
  await goTo("Sorteo");
  expect(screen.queryByText(/Se necesitan/)).toBeNull();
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

it("says each kind of rule", async () => {
  const people = {
    giver: { id: 1, name: "Persona 1" },
    receiver: { id: 2, name: "Persona 2" },
  };
  open(
    organizerState({
      roster: EIGHT_READY,
      rules: [
        { id: 1, kind: "avoid", ...people },
        { id: 2, kind: "force", ...people },
      ],
    }),
  );
  await goTo("Sorteo");
  expect(
    screen.getByText("Persona 1 y Persona 2 no deben tocarse"),
  ).toBeInTheDocument();
  expect(
    screen.getByText("Persona 1 debe regalarle a Persona 2"),
  ).toBeInTheDocument();
  expect(screen.queryByText(/Sin reglas/)).toBeNull();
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

const facts = () =>
  within(screen.getByRole("list", { name: "Tu evento" }))
    .getAllByRole("listitem")
    .map((one) => [one.textContent, one.querySelector("b")?.textContent]);

it.each([
  [{ people: 4, due: null }, "Plan gratis · 4 de 20 personas", "4"],
  [{ people: 2, due: null }, "Plan gratis · 2 de 20 personas", "2"],
  [{ people: 20, due: null }, "Plan gratis · 20 de 20 personas", "20"],
  [{ people: 21, due: null }, "Plan Pro activo"],
  [
    { people: 21, due: { people: 100, amount: "19.00", currency: "PEN" } },
    "Tu grupo necesita el plan Pro",
  ],
  [{ people: 101, due: null, too_big: true }, "Tu grupo necesita el plan Pro"],
])("the panel says the plan of %o", async (billing, text, number) => {
  open(
    organizerState({
      billing: { free: 20, test: true, too_big: false, ...billing },
    }),
  );
  await screen.findByRole("heading", { name: "Hola, Panadería Sol" });
  expect(facts()[0]).toEqual([text, number]);
});

it.each([
  ["2026-12-23", "Faltan 21 días", "21"],
  ["2026-12-03", "Falta 1 día", "1"],
  ["2026-12-02", "¡Es hoy!"],
  ["2026-12-01", "El intercambio ya pasó"],
  [null, "Sin fecha"],
])("the panel counts the days until %s", async (date, text, number) => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 11, 2, 23, 50) });
  open(organizerState({ event: { ...EVENT, date } }));
  await screen.findByRole("heading", { name: "Hola, Panadería Sol" });
  expect(facts()[1]).toEqual([text, number]);
});

it("the panel says the budget with its currency, on every page", async () => {
  open(organizerState());
  await goTo("Los más");
  const [text, amount] = facts()[2];
  expect(amount).toMatch(/^S\/\s50\.00$/);
  expect(text).toBe(`${amount} por regalo`);
});

it("only the current page is marked on the menu", async () => {
  open(organizerState());
  await goTo("Los más");
  expect(
    screen
      .getAllByRole("button", { current: "page" })
      .map((one) => one.textContent),
  ).toEqual(["Los más"]);
});

it("brings what is new when asked", async () => {
  let roster = [];
  open(() => organizerState({ roster }));
  await screen.findByText("Vas por la casilla 1 de 4.");
  roster = [waiting(1)];
  await goTo("Actualizar");
  expect(
    await screen.findByText("Vas por la casilla 2 de 4."),
  ).toBeInTheDocument();
});

const person = (id, changes = {}) => ({
  id,
  name: `Persona ${id}`,
  code: `E${id}`,
  approved: true,
  gift_count: 3,
  drawn: false,
  ...changes,
});
const waiting = (id) => person(id, { approved: false });
const missing = (id) => person(id, { gift_count: 2 });
const drawn = (id) => person(id, { drawn: true });
const ready = [1, 2, 3, 4].map((id) => person(id));

describe("the board", () => {
  const squares = () =>
    within(screen.getByRole("list", { name: "Tu camino" })).getAllByRole(
      "listitem",
    );
  const here = () =>
    squares().filter((one) => one.getAttribute("aria-current") === "step");
  const done = () =>
    squares().map((one) => Boolean(within(one).queryByRole("img")));
  const turn = () => screen.getByRole("region", { name: "Es tu turno" });

  it.each([
    {
      roster: [],
      path: "x---",
      title: "Comparte el enlace",
      text: "Comparte tu enlace",
      buttons: [],
    },
    {
      roster: [...ready, waiting(5)],
      path: "oxo-",
      title: "Aprueba a tu gente",
      text: "1 persona espera tu aprobación.",
      buttons: ["Aprobar", "Ver inscritos"],
    },
    {
      roster: [...ready, missing(5)],
      path: "oox-",
      title: "Espera sus tres regalos",
      text: "Espera a que todos elijan sus regalos.",
      buttons: ["Ver inscritos"],
    },
    {
      roster: ready,
      path: "ooox",
      title: "Sortea",
      text: "Todo está listo para sortear.",
      buttons: ["Ir a sortear"],
    },
    {
      roster: ready.slice(0, 1),
      path: "ooox",
      title: "Sortea",
      text: "Hay 1 persona lista. Se necesitan 4 para sortear.",
      buttons: ["Ir a sortear"],
    },
  ])(
    "waits at $path: $text",
    async ({ roster, path, title, text, buttons }) => {
      open(organizerState({ roster }));
      await screen.findByText(
        `Vas por la casilla ${path.indexOf("x") + 1} de 4.`,
      );
      expect(here()).toHaveLength(1);
      expect(here()[0]).toHaveTextContent(title);
      expect(done()).toEqual([...path].map((square) => square === "o"));
      expect(turn()).toHaveTextContent(text);
      expect(
        within(turn())
          .queryAllByRole("button")
          .map((one) => one.textContent),
      ).toEqual(buttons);
    },
  );

  it("is won when everyone has a secret friend", async () => {
    open(organizerState({ roster: [drawn(1), drawn(2)] }));
    expect(await screen.findByText("¡Llegaste a la meta!")).toBeInTheDocument();
    expect(done()).toEqual([true, true, true, true]);
    expect(here()).toHaveLength(1);
    expect(here()[0]).toHaveTextContent("Sortea");
    expect(here()[0]).toHaveTextContent("2 personas ya tienen amigo secreto.");
    expect(turn()).toHaveTextContent("Tu equipo ya tiene amigo secreto.");
  });

  it("goes back when someone new arrives after the draw", async () => {
    open(organizerState({ roster: [drawn(1), waiting(2)] }));
    await screen.findByText("Vas por la casilla 2 de 4.");
    expect(done()).toEqual([true, false, true, true]);
  });

  it("counts people in each square", async () => {
    open(
      organizerState({
        roster: [...ready, waiting(5), missing(6), missing(7), drawn(8)],
      }),
    );
    await screen.findByText("Vas por la casilla 2 de 4.");
    const texts = squares().map((one) => one.textContent);
    expect(texts[0]).toContain("8 personas inscritas.");
    expect(texts[1]).toContain("1 persona espera tu aprobación.");
    expect(texts[2]).toContain(
      "Listas para sortear: 4. Sin sus tres regalos: 2.",
    );
    expect(texts[3]).toContain("1 persona ya tiene amigo secreto.");
  });

  it("lets approve the first three people who wait", async () => {
    const server = open(organizerState({ roster: [1, 2, 3, 4].map(waiting) }));
    await screen.findByText("Vas por la casilla 2 de 4.");
    expect(turn()).toHaveTextContent("4 personas esperan tu aprobación.");
    expect(turn()).not.toHaveTextContent("Persona 4");
    const row = within(turn()).getByText("Persona 2").closest("li");
    fireEvent.click(within(row).getByRole("button", { name: "Aprobar" }));
    await waitFor(() =>
      expect(server.sent("organizer/approve")).toEqual({
        id: 2,
        approved: true,
      }),
    );
    expect(await screen.findByRole("status")).toHaveTextContent("aprobada");
  });

  it("does one thing at a time", async () => {
    open(organizerState({ roster: [1, 2].map(waiting) }), {
      "organizer/approve": () => new Promise(() => {}),
    });
    const approve = await screen.findAllByRole("button", { name: "Aprobar" });
    fireEvent.click(approve[0]);
    await waitFor(() => expect(approve[0]).toBeDisabled());
    expect(approve[1]).toBeDisabled();
  });

  it("takes to the page of the next move", async () => {
    open(organizerState({ roster: [waiting(1)] }));
    await goTo("Ver inscritos");
    expect(
      screen.getByRole("heading", { name: "Tus jugadores" }),
    ).toBeInTheDocument();
  });

  it("takes to the draw", async () => {
    open(organizerState({ roster: ready }));
    await goTo("Ir a sortear");
    expect(
      screen.getByRole("heading", { name: "4 personas listas" }),
    ).toBeInTheDocument();
  });
});

describe("the players", () => {
  const roster = [waiting(1), missing(2), person(3), drawn(4), person(5)];
  const names = () =>
    screen.queryAllByText(/^Persona \d$/).map((one) => one.textContent);

  it.each([
    ["Todos 5", ["1", "2", "3", "4", "5"]],
    ["Por aprobar 1", ["1"]],
    ["Faltan regalos 1", ["2"]],
    ["Lista para sortear 2", ["3", "5"]],
    ["En el sorteo 1", ["4"]],
  ])("can be seen by kind: %s", async (chip, ids) => {
    open(organizerState({ roster }));
    await goTo("Equipo");
    expect(names()).toHaveLength(5);
    await goTo(chip);
    expect(
      within(screen.getByRole("group", { name: "Ver" }))
        .getAllByRole("button", { pressed: true })
        .map((one) => one.textContent),
    ).toEqual([chip]);
    expect(names()).toEqual(ids.map((id) => `Persona ${id}`));
  });

  it("say when there is nobody of a kind", async () => {
    open(organizerState({ roster: [person(1)] }));
    await goTo("Equipo");
    await goTo("Por aprobar 0");
    expect(screen.getByText("Nadie por aquí.")).toBeInTheDocument();
    await goTo("Todos 1");
    expect(screen.queryByText("Nadie por aquí.")).toBeNull();
  });

  it("invite to share the link when nobody came", async () => {
    open(organizerState({ roster: [] }));
    await goTo("Equipo");
    expect(screen.getByText(/Todavía no hay inscritos/)).toBeInTheDocument();
    expect(screen.queryByText("Nadie por aquí.")).toBeNull();
  });

  it("show how many gifts each one chose", async () => {
    open(organizerState({ roster: [missing(1)] }));
    await goTo("Equipo");
    const gems = screen.getByRole("img", { name: "2 de 3 regalos" });
    expect(gems.querySelectorAll(".is-full")).toHaveLength(2);
    expect(gems.children).toHaveLength(3);
  });

  it("who wait are counted on the menu", async () => {
    open(organizerState({ roster: [waiting(1), waiting(2), person(3)] }));
    const team = await screen.findByRole("button", { name: "Equipo" });
    expect(team.querySelector(".nav-dot")).toHaveTextContent("2");
  });

  it("leave the menu clean when nobody waits", async () => {
    open(organizerState({ roster: ready }));
    const team = await screen.findByRole("button", { name: "Equipo" });
    expect(team.querySelector(".nav-dot")).toBeNull();
  });
});

describe("the wheel", () => {
  const wheel = () => document.querySelector(".wheel");
  const written = () =>
    [...wheel().querySelectorAll("text")].map((one) => one.textContent);

  it("has the first name of everyone who is ready", async () => {
    const roster = [
      person(1, { name: "Ana Soto" }),
      person(2, { name: "Luis Paz" }),
      missing(3),
      drawn(4),
    ];
    open(organizerState({ roster }));
    await goTo("Sorteo");
    expect(written()).toEqual(["Ana", "Luis"]);
    expect(
      screen.getByRole("heading", { name: "2 personas listas" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("1 persona ya tiene amigo secreto."),
    ).toBeInTheDocument();
  });

  it("says one person alone in singular", async () => {
    open(organizerState({ roster: [person(1)] }));
    await goTo("Sorteo");
    expect(
      screen.getByRole("heading", { name: "1 persona lista" }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/ya tienen amigo secreto/)).toBeNull();
  });

  it.each([
    [0, 8],
    [1, 8],
    [8, 8],
    [9, 9],
    [11, 11],
    [30, 30],
  ])(
    "with %i people has %i slices, of another colour than the next one",
    async (people, slices) => {
      const roster = Array.from({ length: people }, (_, at) => person(at + 1));
      open(organizerState({ roster }));
      await goTo("Sorteo");
      const fills = [...wheel().querySelectorAll("path.slice")].map((one) =>
        one.getAttribute("fill"),
      );
      expect(fills).toHaveLength(slices);
      fills.forEach((fill, at) =>
        expect(fill).not.toBe(fills[(at + 1) % slices]),
      );
    },
  );

  it.each([
    [24, 24],
    [25, 0],
  ])(
    "of %i people has %i names, because more would not fit",
    async (people, names) => {
      const roster = Array.from({ length: people }, (_, at) => person(at + 1));
      open(organizerState({ roster }));
      await goTo("Sorteo");
      expect(written()).toHaveLength(names);
    },
  );

  it("shortens the names that would not fit", async () => {
    const roster = [
      person(1, { name: "Abcdefghijklm Paz" }),
      person(2, { name: "Abcdefghijkl Paz" }),
    ];
    open(organizerState({ roster }));
    await goTo("Sorteo");
    expect(written()).toEqual(["Abcdefghijk…", "Abcdefghijkl"]);
  });

  it("turns before the server draws", async () => {
    const server = open(organizerState({ roster: ready }));
    await goTo("Sorteo");
    vi.useFakeTimers();
    fireEvent.click(
      screen.getByRole("button", { name: "Previsualizar sorteo" }),
    );
    expect(wheel().style.getPropertyValue("--turns")).toBe("1");
    expect(
      screen.getByRole("button", { name: "Mezclando nombres…" }),
    ).toBeDisabled();
    await vi.advanceTimersByTimeAsync(1600);
    expect(server.sent("organizer/draw-preview")).toBeUndefined();
    await vi.advanceTimersByTimeAsync(200);
    expect(server.sent("organizer/draw-preview")).toEqual({});
    vi.useRealTimers();
    expect(
      await screen.findByRole("button", { name: "Previsualizar sorteo" }),
    ).toBeEnabled();
  });

  it("turns again for another draft, and nothing can be published meanwhile", async () => {
    const pair = {
      giver: { id: 1, name: "A" },
      receiver: { id: 2, name: "B" },
    };
    const server = open(organizerState({ roster: ready, draft: [pair] }));
    await goTo("Sorteo");
    expect(
      screen.getByRole("heading", { name: "Borrador listo" }),
    ).toBeInTheDocument();
    vi.useFakeTimers();
    fireEvent.click(screen.getByRole("button", { name: "Volver a sortear" }));
    expect(
      screen.getByRole("button", { name: "Publicar sorteo" }),
    ).toBeDisabled();
    await vi.advanceTimersByTimeAsync(1800);
    expect(server.sent("organizer/draw-preview")).toEqual({});
    vi.useRealTimers();
    const again = screen.getByRole("button", { name: "Volver a sortear" });
    await waitFor(() => expect(again).toBeEnabled());
    fireEvent.click(again);
    expect(wheel().style.getPropertyValue("--turns")).toBe("2");
  });
});
