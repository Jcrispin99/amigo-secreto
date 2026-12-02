import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { describe, expect, it } from "vitest";
import App from "./App";
import {
  SESSION,
  fakeServer,
  organizerState,
  participantState,
} from "./fake-server";

const SLEEPY = { id: 7, title: "El más dormilón", votes: 2, my_vote: null };
const VOTED = {
  id: 8,
  title: "El más empeñoso",
  votes: 1,
  my_vote: "Rosa Gil",
};
const RESULTS = [
  { name: "Luis Paz", votes: 2, winner: true },
  { name: "Rosa Gil", votes: 1, winner: false },
];

const board = (categories, published = false) => ({ published, categories });

const card = (title) =>
  screen.getByRole("heading", { name: title }).closest("article");

function confirm() {
  const dialog = screen.getByRole("dialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Confirmar" }));
}

async function openPage(path, routes) {
  window.history.replaceState({}, "", path);
  const server = fakeServer({ session: SESSION, ...routes });
  render(<App />);
  fireEvent.click(await screen.findByRole("button", { name: "Los más" }));
  return server;
}

describe("someone taking part", () => {
  const open = (changes) =>
    openPage("/i/codigo123", {
      invitation: {
        business: "Panadería Sol",
        event: "Amigo secreto",
        registration: "open",
      },
      "participant/state": participantState(changes),
    });

  it("proposes a category, which the organizer will review", async () => {
    const server = await open();
    fireEvent.change(screen.getByLabelText("Nueva categoría"), {
      target: { value: "El más alegre" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Proponer" }));
    await waitFor(() =>
      expect(server.sent("participant/propose")).toEqual({
        title: "El más alegre",
      }),
    );
    expect(await screen.findByRole("status")).toHaveTextContent("la revisará");
    expect(screen.getByLabelText("Nueva categoría")).toHaveValue("");
  });

  it("votes once, after confirming", async () => {
    const server = await open({ awards: board([SLEEPY, VOTED]) });
    const vote = within(card("El más dormilón"));
    expect(vote.getByText("2 votos")).toBeInTheDocument();
    expect(vote.getByRole("button", { name: "Votar" })).toBeDisabled();
    fireEvent.focus(vote.getByLabelText("Elige a una persona"));
    fireEvent.click(vote.getByRole("option", { name: "Luis Paz" }));
    fireEvent.click(vote.getByRole("button", { name: "Votar" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("Luis Paz");
    expect(server.sent("participant/vote")).toBeUndefined();
    confirm();
    await waitFor(() =>
      expect(server.sent("participant/vote")).toEqual({
        category_id: 7,
        nominee_id: 2,
      }),
    );
  });

  it("sees their own vote and cannot vote again", async () => {
    await open({ awards: board([SLEEPY, VOTED]) });
    const voted = within(card("El más empeñoso"));
    expect(voted.getByText("Votaste por Rosa Gil")).toBeInTheDocument();
    expect(voted.getByText("1 voto")).toBeInTheDocument();
    expect(voted.queryByRole("button", { name: "Votar" })).toBeNull();
  });

  it("sees the winners once published, and nothing else to do", async () => {
    await open({ awards: board([{ ...SLEEPY, results: RESULTS }], true) });
    const result = within(card("El más dormilón"));
    const [first, second] = result.getAllByRole("listitem");
    expect(first).toHaveTextContent("Luis Paz2 votos");
    expect(within(first).getByTitle("Ganó")).toBeInTheDocument();
    expect(within(second).queryByTitle("Ganó")).toBeNull();
    expect(screen.queryByRole("button", { name: "Proponer" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Votar" })).toBeNull();
  });

  it("a category without votes says so", async () => {
    await open({
      awards: board([{ ...SLEEPY, votes: 0, results: [] }], true),
    });
    expect(screen.getByText("Nadie votó aquí.")).toBeInTheDocument();
  });

  it("says when there is nothing to vote for yet", async () => {
    await open();
    expect(screen.getByText(/Todavía no hay categorías/)).toBeInTheDocument();
  });

  it("waits for the approval", async () => {
    const me = { ...participantState().me, approved: false };
    await open({ me });
    expect(
      screen.getByRole("heading", { name: "Falta que te aprueben" }),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText("Nueva categoría")).toBeNull();
  });
});

describe("the organizer", () => {
  const open = (awards) =>
    openPage("/", { "organizer/state": organizerState({ awards }) });
  const proposal = {
    id: 9,
    title: "El más puntual",
    votes: 0,
    approved: false,
  };
  const ready = { id: 7, title: "El más dormilón", votes: 2, approved: true };

  it("adds a category", async () => {
    const server = await open(board([]));
    fireEvent.change(screen.getByLabelText("Nueva categoría"), {
      target: { value: "El más alegre" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Agregar" }));
    await waitFor(() =>
      expect(server.sent("organizer/add-category")).toEqual({
        title: "El más alegre",
      }),
    );
  });

  it("approves or removes what people propose", async () => {
    const server = await open(board([proposal, ready]));
    const waiting = within(card("El más puntual"));
    expect(waiting.getByText("Por aprobar")).toBeInTheDocument();
    fireEvent.click(waiting.getByRole("button", { name: "Aprobar" }));
    await waitFor(() =>
      expect(server.sent("organizer/approve-category")).toEqual({ id: 9 }),
    );
    const approved = within(card("El más dormilón"));
    expect(approved.queryByRole("button", { name: "Aprobar" })).toBeNull();
    fireEvent.click(approved.getByRole("button", { name: "Quitar" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("2 votos");
    confirm();
    await waitFor(() =>
      expect(server.sent("organizer/remove-category")).toEqual({ id: 7 }),
    );
  });

  it("publishes the results after confirming", async () => {
    const server = await open(board([ready]));
    fireEvent.click(
      screen.getByRole("button", { name: "Publicar resultados" }),
    );
    expect(server.sent("organizer/publish-awards")).toBeUndefined();
    confirm();
    await waitFor(() =>
      expect(server.sent("organizer/publish-awards")).toEqual({}),
    );
  });

  it("cannot publish without an approved category", async () => {
    await open(board([proposal]));
    expect(
      screen.getByRole("button", { name: "Publicar resultados" }),
    ).toBeDisabled();
  });

  it("sees the results once published", async () => {
    await open(board([{ ...ready, results: RESULTS }], true));
    expect(within(card("El más dormilón")).getByText("Luis Paz")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Quitar" })).toBeNull();
    expect(screen.queryByLabelText("Nueva categoría")).toBeNull();
  });
});
