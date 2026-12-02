import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it } from "vitest";
import App from "./App";
import {
  EVENT,
  REFUSED,
  SESSION,
  fakeServer,
  participantState,
} from "./fake-server";

const INVITATION = {
  business: "Panadería Sol",
  event: "Amigo secreto 2026",
  registration: "open",
};

function open(state, routes = {}) {
  window.history.replaceState({}, "", "/i/codigo123");
  const server = fakeServer({
    session: SESSION,
    invitation: INVITATION,
    "participant/state": state,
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

it("shows who invites and registers with a code, a name and a PIN", async () => {
  let inside = false;
  const server = open(() => (inside ? participantState() : REFUSED), {
    "participant/register": () => {
      inside = true;
      return {};
    },
  });
  expect(
    await screen.findByRole("heading", { name: "Panadería Sol te invita" }),
  ).toBeInTheDocument();
  expect(server.calls.some((c) => c.url.endsWith("?invite=codigo123"))).toBe(
    true,
  );
  await goTo("Inscribirme");
  fill({
    "Tu código": "EMP-001",
    Nombres: "Ana",
    Apellidos: "Soto",
    "Clave de 6 números": "482913",
  });
  fireEvent.click(screen.getByRole("button", { name: "Listo, inscribirme" }));
  expect(
    await screen.findByRole("heading", { name: /Hola, Ana/ }),
  ).toBeInTheDocument();
  expect(server.sent("participant/register")).toEqual({
    invite: "codigo123",
    code: "EMP-001",
    first_name: "Ana",
    last_name: "Soto",
    pin: "482913",
  });
});

it("enters again with the code and the PIN", async () => {
  const server = open(REFUSED);
  await goTo("Ya me inscribí");
  fill({ "Tu código": "EMP-001", "Clave de 6 números": "482913" });
  fireEvent.click(screen.getByRole("button", { name: "Entrar" }));
  await waitFor(() =>
    expect(server.sent("participant/login")).toEqual({
      invite: "codigo123",
      code: "EMP-001",
      pin: "482913",
    }),
  );
});

it("closed registration still lets people enter", async () => {
  open(REFUSED, { invitation: { ...INVITATION, registration: "closed" } });
  expect(
    await screen.findByRole("button", { name: "Inscribirme" }),
  ).toBeDisabled();
  expect(screen.getByText(/inscripciones están cerradas/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Ya me inscribí" })).toBeEnabled();
});

it("says when the link is wrong", async () => {
  open(REFUSED, {
    invitation: { http: 400, error: "Enlace: El enlace no es válido." },
  });
  expect(await screen.findByRole("alert")).toHaveTextContent("no es válido");
});

it("someone inside another event sees this invitation", async () => {
  open(participantState({ invite: "otro" }));
  expect(
    await screen.findByRole("heading", { name: "Panadería Sol te invita" }),
  ).toBeInTheDocument();
});

it("a temporary PIN must be changed before anything else", async () => {
  const me = { ...participantState().me, must_change_pin: true };
  const server = open(participantState({ me }));
  expect(
    await screen.findByRole("heading", { name: "Elige tu clave" }),
  ).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Mis regalos" })).toBeNull();
  fill({ "Clave actual": "111222", "Clave nueva": "739158" });
  fireEvent.click(screen.getByRole("button", { name: "Guardar mi clave" }));
  await waitFor(() =>
    expect(server.sent("participant/change-pin")).toEqual({
      current_pin: "111222",
      pin: "739158",
    }),
  );
});

it("goes on to the home once the temporary PIN is changed", async () => {
  let temporary = true;
  const me = participantState().me;
  open(() => participantState({ me: { ...me, must_change_pin: temporary } }), {
    "participant/change-pin": () => {
      temporary = false;
      return {};
    },
  });
  await screen.findByRole("heading", { name: "Elige tu clave" });
  fill({ "Clave actual": "111222", "Clave nueva": "739158" });
  fireEvent.click(screen.getByRole("button", { name: "Guardar mi clave" }));
  expect(
    await screen.findByRole("heading", { name: /Hola, Ana/ }),
  ).toBeInTheDocument();
});

it("does not leave the PINs written after changing them", async () => {
  open(participantState());
  await goTo("Mi clave");
  fill({ "Clave actual": "482913", "Clave nueva": "739158" });
  fireEvent.click(screen.getByRole("button", { name: "Guardar mi clave" }));
  await waitFor(() =>
    expect(screen.getByLabelText("Clave nueva")).toHaveValue(""),
  );
  expect(screen.getByLabelText("Clave actual")).toHaveValue("");
});

it("keeps what was written when it is refused", async () => {
  open(participantState(), {
    "participant/change-pin": { http: 400, error: "Los datos no coinciden." },
  });
  await goTo("Mi clave");
  fill({ "Clave actual": "482913", "Clave nueva": "739158" });
  fireEvent.click(screen.getByRole("button", { name: "Guardar mi clave" }));
  expect(await screen.findByRole("alert")).toBeInTheDocument();
  expect(screen.getByLabelText("Clave nueva")).toHaveValue("739158");
});

it("changes the PIN and leaves whenever the person wants", async () => {
  const server = open(participantState());
  await goTo("Mi clave");
  expect(screen.getByLabelText("Clave nueva")).toBeRequired();
  await goTo("Cerrar sesión");
  await waitFor(() => expect(server.sent("participant/logout")).toEqual({}));
});

it("saves the three places with an image", async () => {
  const gift = {
    slot: 2,
    title: "Libro",
    description: "",
    url: "",
    price: "20.00",
    image: "/api/participant/gift-image?name=x.webp",
  };
  const server = open(participantState({ gifts: [gift] }));
  await goTo("Mis regalos");
  expect(screen.getByLabelText("Regalo 2")).toHaveValue("Libro");
  expect(screen.getByAltText("Imagen de Libro").getAttribute("src")).toBe(
    gift.image,
  );
  fill({
    "Regalo 1": "Taza",
    "Monto del regalo 1 en PEN (opcional)": "45.90",
  });
  const photo = new File(["x"], "foto.png", { type: "image/png" });
  fireEvent.change(screen.getByLabelText("Imagen del regalo 1 (opcional)"), {
    target: { files: [photo] },
  });
  fireEvent.click(screen.getByLabelText("Quitar imagen del regalo 2"));
  fireEvent.click(screen.getByRole("button", { name: "Guardar mis regalos" }));
  await waitFor(() => expect(server.sent("participant/gifts")).toBeTruthy());
  const body = server.sent("participant/gifts");
  const { gifts } = JSON.parse(body.get("payload"));
  expect(gifts.map(({ title }) => title)).toEqual(["Taza", "Libro", ""]);
  expect(gifts[1].remove_image).toBe(true);
  expect(body.get("image_1").name).toBe("foto.png");
});

const GIFTS = [1, 2, 3].map((slot) => ({
  slot,
  title: `Deseo ${slot}`,
  description: "",
  url: "https://example.com",
  price: "20.00",
  image: null,
}));

it("the secret friend and their gifts appear after the draw, and the own list is fixed", async () => {
  const recipient = { id: 2, name: "Luis Paz", gifts: GIFTS };
  open(participantState({ gifts: GIFTS, recipient }));
  await goTo("Mi amigo secreto");
  expect(screen.getByRole("heading", { name: "Luis Paz" })).toBeInTheDocument();
  expect(screen.getAllByText(/S\/\s20.00/)).toHaveLength(3);
  await goTo("Mis regalos");
  expect(screen.getByText(/Tu lista quedó fija/)).toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Guardar mis regalos" }),
  ).toBeNull();
});

it.each([
  [false, GIFTS, "Falta que te aprueben"],
  [true, [], "Completa tus tres regalos"],
  [true, GIFTS, "Espera el sorteo"],
])("says what is missing (approved %s)", async (approved, gifts, title) => {
  const me = { ...participantState().me, approved };
  open(participantState({ me, gifts }));
  await goTo("Mi amigo secreto");
  expect(screen.getByRole("heading", { name: title })).toBeInTheDocument();
});

it("amounts follow the currency of the event", async () => {
  open(participantState({ event: { ...EVENT, currency: "USD", date: null } }));
  expect(await screen.findByText(/USD\s50.00/)).toBeInTheDocument();
  expect(screen.getByText("Por confirmar")).toBeInTheDocument();
});

const ikoodev = () =>
  screen
    .getAllByRole("link", { name: /Ikoodev/ })
    .map((link) => new URL(link.href).searchParams.get("utm_medium"));

it("the invitation says who makes it", async () => {
  open(REFUSED);
  await screen.findByRole("heading", { name: "Panadería Sol te invita" });
  expect(ikoodev()).toEqual(["invitacion"]);
});

it("Ikoodev is presented once the secret friend is known", async () => {
  open(
    participantState({
      gifts: GIFTS,
      recipient: { id: 2, name: "Luis Paz", gifts: GIFTS },
    }),
  );
  await goTo("Mi amigo secreto");
  expect(ikoodev()).toEqual(["sorteo", "pie"]);
});
