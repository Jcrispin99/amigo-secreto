import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it } from "vitest";
import App from "./App";
import { REFUSED, fakeServer } from "./fake-server";

const ORDER = {
  business: "Panadería Sol",
  event: "Amigo secreto 2026",
  people: 30,
  amount: "49.00",
  currency: "PEN",
  status: "pending",
  test: true,
};

function open(order, routes = {}) {
  window.history.replaceState({}, "", "/pago/ref123");
  const server = fakeServer({
    session: { csrfToken: "token" },
    "organizer/order": order,
    ...routes,
  });
  render(<App />);
  return server;
}

it.each([
  ["Aprobar pago", true, "paid", "Pago aprobado"],
  ["Rechazar pago", false, "rejected", "Pago rechazado"],
])("%s is recorded and shown", async (button, approved, status, title) => {
  let current = "pending";
  const server = open(() => ({ ...ORDER, status: current }), {
    "organizer/test-payment": () => {
      current = status;
      return { status };
    },
  });
  expect(await screen.findByText(/No se cobra dinero/)).toBeInTheDocument();
  expect(screen.getByText(/S\/\s49.00/)).toBeInTheDocument();
  expect(screen.getByText(/hasta 30 personas/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: button }));
  expect(
    await screen.findByRole("heading", { name: title }),
  ).toBeInTheDocument();
  expect(server.sent("organizer/test-payment")).toEqual({
    reference: "ref123",
    approved,
  });
  expect(screen.queryByRole("button", { name: "Aprobar pago" })).toBeNull();
  expect(screen.getByRole("link", { name: "Volver al panel" })).toHaveAttribute(
    "href",
    "/",
  );
});

it("a replaced payment cannot be approved", async () => {
  open({ ...ORDER, status: "cancelled" });
  expect(
    await screen.findByRole("heading", {
      name: "Este pago ya no está vigente",
    }),
  ).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Aprobar pago" })).toBeNull();
});

it("asks to enter when nobody is inside", async () => {
  open(REFUSED);
  await waitFor(() =>
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Ingresa para continuar.",
    ),
  );
  expect(
    screen.getByRole("link", { name: "Volver al panel" }),
  ).toBeInTheDocument();
});
