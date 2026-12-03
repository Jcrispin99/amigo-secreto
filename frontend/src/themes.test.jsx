import { readFileSync } from "node:fs";
import { render, waitFor } from "@testing-library/react";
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

const READABLE = ["--surface", "--raised", "--soft", "--cream"]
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
    ["--on-page", "--page"],
    ["--danger", "--surface"],
    ["--warn-text", "--warn"],
    ["--text", "--warn"],
  ]);

describe.each(["panel", ...THEMES])("design %s", (theme) => {
  it("defines the same colours as the others", () => {
    expect(Object.keys(colors(theme)).sort()).toEqual(
      Object.keys(colors("panel")).sort(),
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

describe("the board of the panel", () => {
  const board = Object.fromEntries(
    [
      ...readFileSync("src/panel.css", "utf8").matchAll(
        /^ {2}(--[\w-]+): (#[0-9a-f]+);/gm,
      ),
    ].map((m) => [m[1], m[2]]),
  );
  const palette = { ...colors("panel"), ...board };

  it.each([
    ["--on-page", "--deep"],
    ["--on-page", "--night"],
    ["--sun", "--page"],
    ["--sun", "--deep"],
    ["--night", "--sun"],
    ["--night", "--mint"],
    ["--night", "--mint-shade"],
  ])("%s is readable on %s", (text, background) => {
    expect(contrast(palette[text], palette[background])).toBeGreaterThanOrEqual(
      4.5,
    );
  });
});

describe("the page", () => {
  const shown = () => document.documentElement.dataset.theme;
  const event = { ...EVENT, theme: "poster" };
  const open = (path, routes) => {
    window.history.replaceState({}, "", path);
    fakeServer({ session: SESSION, ...routes });
    render(<App />);
  };
  beforeEach(() => delete document.documentElement.dataset.theme);

  it("is the panel for organizers, whatever their team sees", async () => {
    open("/", { "organizer/state": organizerState({ event }) });
    await waitFor(() => expect(shown()).toBe("panel"));
  });

  it("has the design of the invitation", async () => {
    const invitation = { business: "Sol", event: "Fiesta", theme: "mail" };
    open("/i/codigo123", { invitation, "participant/state": REFUSED });
    await waitFor(() => expect(shown()).toBe("mail"));
  });

  it("has the design of the event inside", async () => {
    const invitation = { business: "Sol", event: "Fiesta", theme: "poster" };
    const state = participantState({ event });
    open("/i/codigo123", { invitation, "participant/state": state });
    await waitFor(() => expect(shown()).toBe("poster"));
  });

  it("is the panel while paying", async () => {
    const order = { amount: "19.00", currency: "PEN", status: "paid" };
    open("/pago/abc", { "organizer/order": order });
    await waitFor(() => expect(shown()).toBe("panel"));
  });
});
