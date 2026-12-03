import {
  act,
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
  participantState,
} from "./fake-server";
import { STITCH, WIDTH, knitted } from "./designs/knit";
import { letters } from "./designs/scenes";
import { setLocale, t } from "./i18n";

const GIFTS = [1, 2, 3].map((slot) => ({
  slot,
  title: `Deseo ${slot}`,
  description: "",
  url: "",
  price: "20.00",
  image: null,
}));
const RECIPIENT = { id: 2, name: "Luis Paz", gifts: GIFTS };
const OPENERS = {
  paper: "Jalar el lazo",
  poster: "Mostrar todo",
  mail: "Romper el sello",
  machine: "Jugar",
  sweater: "Jalar el hilo",
};
/** jsdom does not know `inert`, only its attribute. */
const hidden = () => document.querySelector(".recipient").hasAttribute("inert");
const step = () => document.querySelector(".reveal").className;
const DESIGNS = Object.keys(OPENERS);

afterEach(() => {
  localStorage.clear();
  vi.useRealTimers();
  vi.restoreAllMocks();
  delete window.matchMedia;
});

function open(state, invitation = {}) {
  window.history.replaceState({}, "", "/i/codigo123");
  fakeServer({
    session: SESSION,
    invitation: {
      business: "Panadería Sol",
      event: "Amigo secreto 2026",
      registration: "open",
      theme: "paper",
      welcome: "",
      ...invitation,
    },
    "participant/state": state,
  });
  return render(<App />);
}

const drawn = (event = {}) =>
  participantState({
    event: { ...EVENT, ...event },
    gifts: GIFTS,
    recipient: RECIPIENT,
  });
const friend = () => screen.queryByRole("heading", { name: "Luis Paz" });

describe.each(DESIGNS)("the design %s", (theme) => {
  const play = async () =>
    fireEvent.click(
      await screen.findByRole("button", { name: OPENERS[theme] }),
    );

  it("invites with the name of the business", async () => {
    open(REFUSED, { theme });
    expect(await screen.findByText(/Panadería Sol/)).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/ide tres regalos/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Inscribirme" })).toBeEnabled();
  });

  it("shows the organizer's own message", async () => {
    open(REFUSED, { theme, welcome: "¡Este año sí adivinan!" });
    expect(await screen.findByText("¡Este año sí adivinan!")).toBeVisible();
    expect(screen.queryByText(/ide tres regalos/)).toBeNull();
  });

  it("hides the friend until the person plays, and remembers it", async () => {
    window.matchMedia = () => ({ matches: true });
    const { unmount } = open(drawn({ theme }), { theme });
    const opener = await screen.findByRole("button", { name: OPENERS[theme] });
    expect(hidden()).toBe(true);
    expect(step()).toBe("reveal is-covered");
    await play();
    await waitFor(() => expect(friend()).toHaveFocus());
    expect(hidden()).toBe(false);
    expect(step()).toBe("reveal is-open");
    expect(opener).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ikoodev" })).toBeInTheDocument();
    expect(localStorage.getItem("seen:codigo123:1:2")).toBe("yes");
    unmount();
    open(drawn({ theme }), { theme });
    expect(
      await screen.findByRole("heading", { name: "Luis Paz" }),
    ).toBeVisible();
    expect(screen.queryByRole("button", { name: OPENERS[theme] })).toBeNull();
    expect(step().trim()).toBe("reveal");
  });

  it("shows the friend at once when the organizer prefers it", async () => {
    open(drawn({ theme, reveal: "direct" }), { theme });
    expect(
      await screen.findByRole("heading", { name: "Luis Paz" }),
    ).toBeVisible();
    expect(hidden()).toBe(false);
    expect(screen.queryByRole("button", { name: OPENERS[theme] })).toBeNull();
  });
});

it("another friend, in another event or for another person, is hidden again", async () => {
  localStorage.setItem("seen:codigo123:1:9", "yes");
  localStorage.setItem("seen:codigo123:7:2", "yes");
  localStorage.setItem("seen:otro:1:2", "yes");
  open(drawn());
  await screen.findByRole("button", { name: "Jalar el lazo" });
  expect(hidden()).toBe(true);
});

it("the claw takes its time before showing the friend", async () => {
  open(drawn({ theme: "machine" }), { theme: "machine" });
  const button = await screen.findByRole("button", { name: "Jugar" });
  vi.useFakeTimers();
  const scene = () => document.querySelector(".machine-scene").className;
  fireEvent.click(button);
  expect(scene()).toContain("is-down");
  fireEvent.click(button);
  act(() => vi.advanceTimersByTime(1300));
  expect(scene()).toContain("is-up");
  fireEvent.click(button);
  expect(scene()).toContain("is-up");
  expect(hidden()).toBe(true);
  act(() => vi.advanceTimersByTime(1100));
  expect(hidden()).toBe(false);
});

it("leaving while the claw moves changes nothing", async () => {
  const { unmount } = open(drawn({ theme: "machine" }), { theme: "machine" });
  const button = await screen.findByRole("button", { name: "Jugar" });
  vi.useFakeTimers();
  fireEvent.click(button);
  unmount();
  vi.advanceTimersByTime(5000);
  expect(localStorage.getItem("seen:codigo123:1:2")).toBeNull();
});

describe("scratching the poster", () => {
  /** jsdom has no PointerEvent with a position, and a mouse event carries the same. */
  const moveTo = (clientX) =>
    new MouseEvent("pointermove", { bubbles: true, clientX, clientY: 100 });
  async function scratched(...strokes) {
    const drawing = new Proxy(
      {},
      { get: (target, key) => (target[key] ??= vi.fn()), set: () => true },
    );
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
      drawing,
    );
    vi.spyOn(
      HTMLCanvasElement.prototype,
      "getBoundingClientRect",
    ).mockReturnValue({ left: 0, top: 0, width: 366, height: 632 });
    open(drawn({ theme: "poster" }), { theme: "poster" });
    await screen.findByRole("button", { name: "Mostrar todo" });
    const canvas = document.querySelector("canvas");
    for (const [type, clientX] of strokes)
      if (type === "pointerLeave") fireEvent.pointerLeave(canvas);
      else fireEvent(canvas, moveTo(clientX));
    return { drawing, concealed: hidden() };
  }
  const strokes = (n) =>
    Array.from({ length: n }, (_, at) => ["pointerMove", (at % 2) * 360]);

  it("shows the friend after rubbing enough", async () => {
    const { drawing, concealed } = await scratched(...strokes(10));
    expect(drawing.stroke).toHaveBeenCalled();
    expect(concealed).toBe(false);
  });

  it("is not enough with a little", async () => {
    expect((await scratched(...strokes(4))).concealed).toBe(true);
  });

  it("does not count moving without touching", async () => {
    const lifted = strokes(20).flatMap((move) => [move, ["pointerLeave", 0]]);
    const { drawing, concealed } = await scratched(...lifted);
    expect(drawing.stroke).not.toHaveBeenCalled();
    expect(concealed).toBe(true);
  });
});

it("writes the question on the paint even without its letters", async () => {
  const pen = { scale: vi.fn(), fillRect: vi.fn(), beginPath: vi.fn() };
  Object.assign(pen, { arc: vi.fn(), fill: vi.fn(), fillText: vi.fn() });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(pen);
  document.fonts = { load: vi.fn(() => Promise.reject(new Error("offline"))) };
  open(drawn({ theme: "poster" }), { theme: "poster" });
  await waitFor(() => expect(pen.fillText).toHaveBeenCalled());
  delete document.fonts;
  expect(pen.fillText.mock.calls[0][0]).toBe("¿Quién es?");
  expect(pen.globalCompositeOperation).toBe("destination-out");
});

it("knows the longest word of a name", () => {
  expect(letters("Ana Villavicencio Paz")).toEqual({ "--letters": 13 });
});

describe("the sweater", () => {
  const knitted = () => document.querySelectorAll(".sweater-knit path").length;

  it("has the title knitted in the visitor's language", async () => {
    const drawings = {};
    for (const locale of ["es-PE", "en-US", "fr-FR", "it-IT", "de-DE"]) {
      await setLocale(locale);
      const { unmount } = open(REFUSED, { theme: "sweater" });
      const button = await screen.findByRole("button", {
        name: t("Inscribirme"),
      });
      expect(button).toBeVisible();
      expect(knitted()).toBeGreaterThan(0);
      drawings[locale] = document.querySelector(".sweater-knit").innerHTML;
      unmount();
    }
    expect(new Set(Object.values(drawings)).size).toBe(5);
  });
});

describe("the loom", () => {
  /** The stitches of some rows, as they are seen: one character for each. */
  function seen(words, from, to) {
    const { height, paths } = knitted(words);
    const grid = Array.from({ length: height / STITCH }, () =>
      Array(WIDTH / STITCH).fill("."),
    );
    for (const { color, d } of paths)
      for (const [, x, y, run] of d.matchAll(/M(\d+) (\d+)h(\d+)/g))
        for (let at = 0; at < run / STITCH; at++)
          grid[y / STITCH][x / STITCH + at] = color;
    return grid.slice(from, to).map((row) => row.join(""));
  }

  it("writes the first line in white and the second in yellow, centered", () => {
    expect(seen(["AMI", "SE"], 8, 20)).toEqual([
      ".........111.1...1.1..........",
      ".........1.1.11.11.1..........",
      ".........111.1.1.1.1..........",
      ".........1.1.1...1.1..........",
      ".........1.1.1...1.1..........",
      "..............................",
      "..............................",
      "...........333.333............",
      "...........3...3..............",
      "...........333.333............",
      ".............3.3..............",
      "...........333.333............",
    ]);
  });

  it("splits a word that is too wide", () => {
    expect(seen(["WICHTELN"], 8, 20)).toEqual(seen(["WICH", "TELN"], 8, 20));
    expect(seen(["WICHTELN"], 15, 16)[0]).toMatch(/3/);
    expect(seen(["SECRETO"], 15, 16)[0]).not.toMatch(/3/);
  });

  it("has trees when there is nothing to say", () => {
    expect(seen([], 8, 10)).toEqual([
      "....1.........1.........1.....",
      "...111.......111.......111....",
    ]);
  });
});

describe("inside", () => {
  it("marks the screen that is open, and only that one", async () => {
    open(participantState());
    const tab = (name) => screen.getByRole("button", { name });
    await screen.findByRole("heading", { name: /Hola, Ana/ });
    expect(document.querySelector(".eyebrow")).toBeNull();
    expect(tab("Mi amigo secreto")).toHaveAttribute("aria-current", "page");
    expect(tab("Los más")).not.toHaveAttribute("aria-current");
    fireEvent.click(tab("Mi clave"));
    expect(tab("Mi clave")).toHaveAttribute("aria-current", "page");
    expect(tab("Mi amigo secreto")).not.toHaveAttribute("aria-current");
  });

  it("brings what is new", async () => {
    let state = participantState();
    open(() => state);
    await screen.findByRole("heading", { name: /Hola, Ana/ });
    state = drawn({ reveal: "direct" });
    fireEvent.click(screen.getByRole("button", { name: "Actualizar" }));
    await waitFor(() => expect(friend()).toBeInTheDocument());
  });

  it("forgets the last message when going to another screen", async () => {
    open(participantState());
    fireEvent.click(
      await screen.findByRole("button", { name: "Guardar mis regalos" }),
    );
    await screen.findByRole("status");
    fireEvent.click(screen.getByRole("button", { name: "Los más" }));
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("has nowhere else to go with a temporary PIN", async () => {
    const me = { ...participantState().me, must_change_pin: true };
    open(participantState({ me }));
    await screen.findByRole("heading", { name: "Elige tu clave" });
    expect(screen.queryByRole("navigation")).toBeNull();
  });
});

describe("voting", () => {
  const CATEGORY = { id: 5, title: "El más dormilón", votes: 0, my_vote: null };
  const team = (n) =>
    Array.from({ length: n }, (_, at) => ({
      id: at + 2,
      name: `Persona ${at + 2}`,
    }));
  async function vote(colleagues) {
    open(
      participantState({
        colleagues,
        awards: { published: false, categories: [CATEGORY] },
      }),
    );
    fireEvent.click(await screen.findByRole("button", { name: "Los más" }));
  }

  it("shows the faces of a small team", async () => {
    await vote(team(8));
    const faces = within(
      screen.getByRole("group", { name: "Elige a una persona" }),
    );
    const one = faces.getByRole("button", { name: "Persona 3" });
    expect(one).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(one);
    expect(one).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "Votar" }));
    expect(screen.getByRole("dialog")).toHaveTextContent(
      "¿Votar por Persona 3?",
    );
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Tab" });
    expect(screen.getByRole("dialog")).toBeVisible();
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("lets people search in a big one", async () => {
    await vote(team(9));
    expect(screen.getByRole("combobox", { name: /Elige/ })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Persona 3" })).toBeNull();
  });
});

describe("the organizer's presentation", () => {
  async function presentation(event = {}) {
    let saved = { ...EVENT, ...event };
    window.history.replaceState({}, "", "/");
    const server = fakeServer({
      session: SESSION,
      "organizer/state": () => organizerState({ event: saved }),
      "organizer/presentation": (data) => {
        saved = { ...saved, ...data };
        return {};
      },
    });
    render(<App />);
    fireEvent.click(await screen.findByRole("button", { name: "Evento" }));
    return server;
  }
  const phone = () => screen.getByRole("group", { name: "Vista previa" });
  const radio = (name) => screen.getByRole("radio", { name });

  it("starts with what the event has", async () => {
    await presentation({ theme: "mail", reveal: "direct", welcome: "Hola" });
    expect(radio("Correo secreto")).toBeChecked();
    expect(radio("Directo")).toBeChecked();
    expect(screen.getByLabelText("Tu mensaje de invitación")).toHaveValue(
      "Hola",
    );
    expect(await within(phone()).findByText("Hola")).toBeVisible();
    expect(screen.getAllByText("Hola")).toHaveLength(2);
    expect(phone().querySelector(".guest").dataset.theme).toBe("mail");
  });

  it("draws the five designs small, only to be looked at", async () => {
    await presentation();
    const small = [...document.querySelectorAll(".miniature")];
    expect(small).toHaveLength(5);
    for (const one of small) {
      expect(one).toHaveAttribute("aria-hidden", "true");
      expect(one).toHaveAttribute("inert");
    }
  });

  it.each([
    ["Papel de regalo", "paper"],
    ["Cartel chicha", "poster"],
    ["Correo secreto", "mail"],
    ["La máquina", "machine"],
    ["Suéter navideño", "sweater"],
  ])("offers %s and shows it before saving", async (name, theme) => {
    const server = await presentation({
      theme: theme === "paper" ? "mail" : "paper",
    });
    fireEvent.click(radio(name));
    await waitFor(() =>
      expect(phone().querySelector(`.guest-${theme}`)).not.toBeNull(),
    );
    expect(server.sent("organizer/presentation")).toBeUndefined();
    fireEvent.click(radio("Directo"));
    fireEvent.change(screen.getByLabelText("Tu mensaje de invitación"), {
      target: { value: "¡A jugar!" },
    });
    expect(await within(phone()).findByText("¡A jugar!")).toBeVisible();
    const save = screen.getByRole("button", { name: "Guardar presentación" });
    fireEvent.click(save);
    expect(save).toBeDisabled();
    await waitFor(() =>
      expect(server.sent("organizer/presentation")).toEqual({
        theme,
        reveal: "direct",
        welcome: "¡A jugar!",
      }),
    );
    expect(await screen.findByRole("status")).toHaveTextContent("guardada");
  });

  it("lets the organizer try the surprise and see Los más", async () => {
    await presentation();
    const before = Object.keys(localStorage);
    const tab = (name) => screen.getByRole("button", { name });
    const onlyToLookAt = () =>
      phone().querySelector(".phone-screen").hasAttribute("inert");
    expect(screen.getByLabelText("Tu mensaje de invitación")).toHaveAttribute(
      "maxlength",
      "160",
    );
    expect(onlyToLookAt()).toBe(true);
    expect(tab("Invitación")).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(tab("Descubrir"));
    expect(tab("Invitación")).toHaveAttribute("aria-pressed", "false");
    expect(tab("Descubrir")).toHaveAttribute("aria-pressed", "true");
    expect(onlyToLookAt()).toBe(false);
    const bow = await within(phone()).findByRole("button", {
      name: "Jalar el lazo",
    });
    fireEvent.click(bow);
    expect(
      within(phone()).getByRole("heading", { name: "Mateo Ríos" }),
    ).toBeVisible();
    expect(hidden()).toBe(false);
    expect(Object.keys(localStorage)).toEqual(before);
    fireEvent.click(radio("Correo secreto"));
    await within(phone()).findByRole("button", { name: "Romper el sello" });
    fireEvent.click(radio("Papel de regalo"));
    await within(phone()).findByRole("button", { name: "Jalar el lazo" });
    expect(hidden()).toBe(true);
    fireEvent.click(radio("Directo"));
    await waitFor(() =>
      expect(
        within(phone()).queryByRole("button", { name: "Jalar el lazo" }),
      ).toBeNull(),
    );
    const tabs = screen.getByRole("group", { name: "Qué pantalla ver" });
    fireEvent.click(within(tabs).getByRole("button", { name: "Los más" }));
    expect(
      await within(phone()).findByRole("heading", { name: "Los más" }),
    ).toBeVisible();
  });
});
