import { readFileSync } from "node:fs";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import App from "./App";
import { THEMES } from "./themes";
import {
  EVENT,
  REFUSED,
  SESSION,
  fakeServer,
  organizerState,
  participantState,
} from "./fake-server";

const css = readFileSync("src/styles.css", "utf8");
const block = (theme) =>
  css.match(new RegExp(`\\[data-theme="${theme}"\\] \\{([^}]*)\\}`))[1];
const colors = (theme) =>
  Object.fromEntries(
    [...block(theme).matchAll(/(--[\w-]+): (#[0-9a-f]+);/g)].map((m) => [
      m[1],
      m[2],
    ]),
  );

function luminance(hex) {
  const full = hex.length === 4 ? hex.replace(/[0-9a-f]/g, "$&$&") : hex;
  const [r, g, b] = [1, 3, 5].map((at) => {
    const value = parseInt(full.slice(at, at + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(one, other) {
  const [dark, light] = [luminance(one), luminance(other)].sort(
    (a, b) => a - b,
  );
  return (light + 0.05) / (dark + 0.05);
}

const READABLE = ["--page", "--surface", "--raised", "--soft", "--cream"]
  .flatMap((background) =>
    ["--text", "--heading", "--muted", "--primary"].map((text) => [
      text,
      background,
    ]),
  )
  .concat([
    ["--on-primary", "--primary"],
    ["--on-primary", "--primary-hover"],
    ["--accent", "--surface"],
    ["--accent", "--page"],
    ["--danger", "--surface"],
    ["--warn-text", "--warn"],
    ["--text", "--warn"],
  ]);

describe.each(THEMES)("design %s", (theme) => {
  it("defines the same colours as the others", () => {
    expect(Object.keys(colors(theme)).sort()).toEqual(
      Object.keys(colors("christmas")).sort(),
    );
  });

  it.each(READABLE)("%s is readable on %s", (text, background) => {
    const palette = colors(theme);
    expect(contrast(palette[text], palette[background])).toBeGreaterThanOrEqual(
      4.5,
    );
  });
});

it("every colour belongs to a design", () => {
  const rest = css.replace(/\[data-theme="\w+"\] \{[^}]*\}/g, "");
  expect(rest.match(/#[0-9a-f]{3,8}\b/g)).toBeNull();
});

describe("the page", () => {
  const shown = () => document.documentElement.dataset.theme;
  const event = { ...EVENT, theme: "night" };
  const open = (path, routes) => {
    window.history.replaceState({}, "", path);
    const server = fakeServer({ session: SESSION, ...routes });
    render(<App />);
    return server;
  };
  beforeEach(() => delete document.documentElement.dataset.theme);

  it("is Christmas for visitors", async () => {
    open("/", { "organizer/state": REFUSED });
    await waitFor(() => expect(shown()).toBe("christmas"));
  });

  it("has the design of the invitation", async () => {
    const invitation = { business: "Sol", event: "Fiesta", theme: "party" };
    open("/i/codigo123", { invitation, "participant/state": REFUSED });
    await waitFor(() => expect(shown()).toBe("party"));
  });

  it("has the design of the event inside", async () => {
    const invitation = { business: "Sol", event: "Fiesta", theme: "night" };
    const state = participantState({ event });
    open("/i/codigo123", { invitation, "participant/state": state });
    await waitFor(() => expect(shown()).toBe("night"));
  });

  it("has the design of the event while paying", async () => {
    const order = { amount: "19.00", currency: "PEN", status: "paid" };
    open("/pago/abc", { "organizer/order": { ...order, theme: "love" } });
    await waitFor(() => expect(shown()).toBe("love"));
  });

  it("changes when the organizer chooses another", async () => {
    let theme = "christmas";
    const server = open("/", {
      "organizer/state": () => organizerState({ event: { ...EVENT, theme } }),
      "organizer/theme": (data) => {
        theme = data.theme;
        return {};
      },
    });
    fireEvent.click(await screen.findByRole("button", { name: "Evento" }));
    expect(screen.getByRole("button", { name: "Navidad" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    fireEvent.click(screen.getByRole("button", { name: "Nieve" }));
    await waitFor(() => expect(shown()).toBe("snow"));
    expect(server.sent("organizer/theme")).toEqual({ theme: "snow" });
    expect(screen.getByRole("button", { name: "Nieve" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });
});
