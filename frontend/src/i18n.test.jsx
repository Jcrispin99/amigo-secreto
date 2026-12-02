import { readFileSync, readdirSync } from "node:fs";
import { parse } from "@babel/parser";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import en from "./locales/en.json";
import pt from "./locales/pt.json";
import { currencyName, firstLanguage, plural, setLanguage, t } from "./i18n";
import {
  REFUSED,
  SESSION,
  fakeServer,
  organizerState,
  participantState,
} from "./fake-server";
import { dateLabel, money } from "./shared";

const FILES = readdirSync("src").filter(
  (name) => /\.jsx?$/.test(name) && !/test|fake-server|main/.test(name),
);

function walk(node, visit, parents = []) {
  if (!node || typeof node.type !== "string") return;
  visit(node, parents);
  for (const child of Object.values(node).flat())
    walk(child, visit, [node, ...parents]);
}

const isT = (node) =>
  node.type === "CallExpression" && ["t", "plural"].includes(node.callee.name);

/** What a person could read: it starts like a sentence or has Spanish letters. */
const readable = (text) =>
  /^\s*[¿¡]?[A-ZÁÉÍÓÚÑ].*[a-záéíóúñ]/.test(text) || /[áéíóúñ¿¡«]/.test(text);

const CODE = new Set([
  ...["Enter", "Escape", "ArrowDown", "ArrowUp", "NFD"],
  ...["Content-Type", "Accept-Language", "X-CSRFToken", "Ikoodev"],
]);

/** Every text of the screens: the ones given to t(), and the ones nobody marked. */
function texts() {
  const marked = new Set();
  const loose = [];
  for (const name of FILES) {
    const source = readFileSync(`src/${name}`, "utf8");
    const tree = parse(source, { sourceType: "module", plugins: ["jsx"] });
    walk(tree, (node, parents) => {
      if (isT(node))
        node.arguments
          .filter((argument) => argument.type === "StringLiteral")
          .forEach((argument) => marked.add(argument.value));
      const text = {
        JSXText: () => node.value.trim(),
        StringLiteral: () => node.value,
        TemplateElement: () => node.value.raw,
      }[node.type]?.();
      if (!text || parents.some(isT) || CODE.has(text.trim())) return;
      const attribute = parents.find(({ type }) => type === "JSXAttribute");
      if (["d", "className"].includes(attribute?.name.name)) return;
      if (name === "i18n.js" || parents[0].type === "ImportDeclaration") return;
      const words = {
        JSXText: /\p{L}{2}/u,
        TemplateElement: /\s\p{L}{3}|\p{L}{3}\s/u,
      }[node.type]?.test(text);
      if (words || readable(text))
        loose.push(`${name}:${node.loc.start.line} ${text}`);
    });
  }
  return { marked: [...marked].sort(), loose };
}

const places = (text) => (text.match(/\{\w+\}/g) ?? []).sort();

describe("the texts", () => {
  const { marked, loose } = texts();

  it("are all marked for translation", () => expect(loose).toEqual([]));

  it.each([
    ["English", en],
    ["Portuguese", pt],
  ])("are exactly the ones translated to %s", (_, catalog) => {
    expect(Object.keys(catalog).sort()).toEqual(marked);
    for (const [text, translated] of Object.entries(catalog)) {
      expect(translated.trim(), text).not.toBe("");
      expect(places(translated), text).toEqual(places(text));
    }
  });
});

describe("the language", () => {
  afterEach(() => vi.unstubAllGlobals());
  const speaks = (...languages) => {
    localStorage.clear();
    vi.stubGlobal("navigator", { languages });
    return firstLanguage();
  };

  it("is the first one of the browser that we speak", () => {
    expect(speaks("en-GB")).toBe("en");
    expect(speaks("fr-FR", "pt-PT", "en")).toBe("pt");
    expect(speaks("es-MX")).toBe("es");
  });

  it("is Spanish when we speak none of them", () => {
    expect(speaks("fr", "de")).toBe("es");
    expect(speaks()).toBe("es");
  });

  it("is remembered when someone chooses it", () => {
    setLanguage("pt");
    expect(firstLanguage()).toBe("pt");
    localStorage.setItem("language", "xx");
    expect(firstLanguage()).not.toBe("xx");
  });

  it("changes texts, amounts, dates and currencies", () => {
    expect(t("Clave de 6 números")).toBe("Clave de 6 números");
    expect(plural(1, "{n} voto", "{n} votos")).toBe("1 voto");
    setLanguage("en");
    expect(t("{business} te invita", { business: "Sol" })).toBe(
      "Sol invites you",
    );
    expect(plural(1, "{n} voto", "{n} votos")).toBe("1 vote");
    expect(plural(0, "{n} voto", "{n} votos")).toBe("0 votes");
    expect(money("1234.5", "USD")).toBe("$1,234.50");
    expect(dateLabel("2026-12-23")).toBe("December 23");
    expect(dateLabel(null)).toBe("To be confirmed");
    expect(currencyName("EUR")).toBe("EUR · Euro");
    setLanguage("pt");
    expect(money("1234.5", "BRL")).toMatch(/R\$\s1\.234,50/);
    expect(dateLabel("2026-12-23")).toBe("23 de dezembro");
  });
});

describe("the page", () => {
  const open = (path, routes) => {
    window.history.replaceState({}, "", path);
    const server = fakeServer({ session: SESSION, ...routes });
    render(<App />);
    return server;
  };
  const choose = (value) =>
    fireEvent.change(
      screen.getByRole("combobox", { name: /Idioma|Language/ }),
      {
        target: { value },
      },
    );

  it("changes when a visitor chooses another, and the server is told", async () => {
    const server = open("/", { "organizer/state": REFUSED });
    await screen.findByRole("button", { name: "Registrar mi negocio" });
    expect(document.documentElement.lang).toBe("es");
    expect(server.calls.at(-1).headers["Accept-Language"]).toBe("es-PE");
    choose("en");
    expect(
      await screen.findByRole("button", { name: "Register my business" }),
    ).toBeInTheDocument();
    expect(document.documentElement.lang).toBe("en");
    expect(document.title).toMatch(/^Secret friend/);
    expect(server.calls.at(-1).headers["Accept-Language"]).toBe("en-US");
  });

  it("can be changed inside too", async () => {
    open("/i/codigo123", {
      invitation: { business: "Sol", event: "Fiesta", theme: "party" },
      "participant/state": participantState(),
    });
    await screen.findByRole("heading", { name: /Hola, Ana/ });
    choose("pt");
    expect(
      await screen.findByRole("heading", { name: /Olá, Ana/ }),
    ).toBeInTheDocument();
  });

  it("shows the currencies in the language", async () => {
    setLanguage("en");
    open("/", { "organizer/state": organizerState() });
    fireEvent.click(await screen.findByRole("button", { name: "Event" }));
    expect(
      screen.getByRole("option", { name: "USD · US Dollar" }),
    ).toBeInTheDocument();
  });

  it("says the payment result in the language", async () => {
    setLanguage("en");
    const order = { amount: "19.00", currency: "PEN", status: "paid" };
    open("/pago/abc", { "organizer/order": order });
    await waitFor(() =>
      expect(
        screen.getByRole("heading", { name: "Payment approved" }),
      ).toBeInTheDocument(),
    );
  });
});
