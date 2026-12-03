import { readFileSync, readdirSync } from "node:fs";
import { parse } from "@babel/parser";
import i18next from "i18next";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import {
  LANGUAGES,
  currencyName,
  firstLocale,
  locale,
  plural,
  setLocale,
  startLanguage,
  t,
} from "./i18n";
import {
  REFUSED,
  SESSION,
  fakeServer,
  organizerState,
  participantState,
} from "./fake-server";
import { dateLabel, money } from "./shared";

const CATALOGS = Object.entries(
  import.meta.glob("./locales/*.json", { import: "default", eager: true }),
).map(([path, catalog]) => [path.match(/(\w+)\.json/)[1], catalog]);
const { pt } = Object.fromEntries(CATALOGS);

const FILES = readdirSync("src", { recursive: true }).filter(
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
  ...["Ana", "Luis Paz", "Rosa Gil", "Mateo Ríos", "Carla Vera"],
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
      if (["d", "className", "transform"].includes(attribute?.name.name))
        return;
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

  it("have a translation for each language", () =>
    expect(CATALOGS.map(([code]) => code)).toEqual(
      Object.keys(LANGUAGES)
        .filter((code) => code !== "es")
        .sort(),
    ));

  it.each(CATALOGS)(
    "are exactly the ones translated to %s",
    (language, catalog) => {
      expect(Object.keys(catalog).sort()).toEqual(marked);
      const left = Object.entries(catalog).filter(
        ([text, translated]) => text === translated && text.length > 20,
      );
      expect(left, language).toEqual([]);
      for (const [text, translated] of Object.entries(catalog)) {
        expect(translated.trim(), text).not.toBe("");
        expect(places(translated), text).toEqual(places(text));
      }
    },
  );
});

describe("the language", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
  /** Someone opens the page for the first time, in this time zone. */
  const opens = (timeZone, ...languages) => {
    localStorage.clear();
    vi.stubGlobal("navigator", { languages });
    vi.spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions").mockReturnValue({
      timeZone,
    });
    return firstLocale();
  };

  it.each([
    ["America/Lima", "es-PE"],
    ["America/Buenos_Aires", "es-AR"],
    ["America/Sao_Paulo", "pt-BR"],
    ["Europe/Lisbon", "pt-PT"],
    ["Europe/London", "en-GB"],
    ["Asia/Kolkata", "en-IN"],
    ["Europe/Paris", "fr-FR"],
    ["Africa/Dakar", "fr-SN"],
    ["Europe/Rome", "it-IT"],
    ["Europe/Berlin", "de-DE"],
    ["Europe/Vienna", "de-AT"],
  ])("is the one of the country: %s", (timeZone, expected) => {
    expect(opens(timeZone, "ja-JP")).toBe(expected);
    expect(opens(timeZone)).toBe(expected);
  });

  it("is the browser's when the country speaks it too", () => {
    expect(opens("America/New_York", "fr", "es-MX", "en")).toBe("es-US");
    expect(opens("America/New_York", "pt-BR")).toBe("en-US");
    expect(opens("America/Puerto_Rico", "en-US")).toBe("en-PR");
    expect(opens("America/Toronto", "fr-CA")).toBe("fr-CA");
    expect(opens("Europe/Zurich", "it")).toBe("it-CH");
  });

  it("is the browser's, or English, where none of ours is spoken", () => {
    expect(opens("Asia/Tokyo", "ja", "pt-BR", "es")).toBe("pt-JP");
    expect(opens("Asia/Tokyo", "ja")).toBe("en-JP");
  });

  it("follows the browser's country when the time zone does not say it", () => {
    expect(opens("UTC", "es-MX")).toBe("es-MX");
    expect(opens("UTC", "pt")).toBe("pt-BR");
    expect(opens(undefined, "ja")).toBe("en-JP");
    expect(opens("UTC", "en-001")).toBe("en-US");
    expect(opens("UTC")).toBe("en-US");
  });

  it("is remembered when someone chooses it", async () => {
    await setLocale("pt-AO");
    await setLocale("es-PE");
    localStorage.setItem("locale", "pt-AO");
    await startLanguage();
    expect(locale()).toBe("pt-AO");
    expect(t("Amigo secreto")).toBe(pt["Amigo secreto"]);
  });

  it.each(["xx-PE", "es-XX", "es", "", "<b>", "es-PE-x"])(
    "is guessed again when what was saved is not valid: %s",
    (saved) => {
      opens("America/Lima");
      localStorage.setItem("locale", saved);
      expect(firstLocale()).toBe("es-PE");
    },
  );

  it("changes texts, amounts, dates and currencies", async () => {
    expect(t("Clave de 6 números")).toBe("Clave de 6 números");
    expect(plural(1, "{n} voto", "{n} votos")).toBe("1 voto");
    expect(plural(2, "{n} de {all}", "{n} de las {all}", { all: 4 })).toBe(
      "2 de las 4",
    );
    await setLocale("en-US");
    expect(t("{business} te invita", { business: "Sol" })).toBe(
      "Sol invites you",
    );
    expect(plural(1, "{n} voto", "{n} votos")).toBe("1 vote");
    expect(plural(0, "{n} voto", "{n} votos")).toBe("0 votes");
    expect(money("1234.5", "USD")).toBe("$1,234.50");
    expect(dateLabel("2026-12-23")).toBe("December 23");
    expect(dateLabel(null)).toBe("To be confirmed");
    expect(currencyName("EUR")).toBe("EUR · Euro");
    await setLocale("fr-FR");
    expect(plural(0, "{n} voto", "{n} votos")).toBe("0 vote");
    expect(plural(2, "{n} voto", "{n} votos")).toBe("2 votes");
    await setLocale("pt-BR");
    expect(money("1234.5", "BRL")).toMatch(/R\$\s1\.234,50/);
    expect(dateLabel("2026-12-23")).toBe("23 de dezembro");
    expect(t("Algo sin traducir")).toBe("Algo sin traducir");
  });

  it("writes amounts as the country does", async () => {
    expect(money("1234.5", "PEN")).toMatch(/S\/\s1,234\.50/);
    await setLocale("de-CH");
    expect(money("1234.5", "CHF")).toMatch(/CHF\s1’234\.50/);
    await setLocale("es-AR");
    expect(money("1234.5", "ARS")).toMatch(/\$\s1\.234,50/);
  });

  it("keeps a text as someone wrote it", async () => {
    await setLocale("en-US");
    const business = "<Sol> & $t(Luna) {n}";
    expect(t("{business} te invita", { business })).toBe(
      "<Sol> & $t(Luna) {n} invites you",
    );
    expect(t("{business} te invita", { business: "Sol", lng: "pt" })).toBe(
      "Sol invites you",
    );
    expect(t("Nota: uno. Dos")).toBe("Nota: uno. Dos");
  });

  it.each([["es", {}], ...CATALOGS])(
    "finds every text, and only asks for files that exist: %s",
    async (one, catalog) => {
      const failed = vi.fn();
      i18next.on("failedLoading", failed);
      await setLocale(`${one}-CH`);
      await startLanguage();
      for (const [text, translated] of Object.entries(catalog)) {
        const same = places(text).map((place) => [place.slice(1, -1), place]);
        expect(t(text, Object.fromEntries(same))).toBe(translated);
      }
      i18next.off("failedLoading", failed);
      expect(failed).not.toHaveBeenCalled();
    },
  );
});

describe("the page", () => {
  const open = (path, routes) => {
    window.history.replaceState({}, "", path);
    const server = fakeServer({ session: SESSION, ...routes });
    render(<App />);
    return server;
  };
  const choose = (label, value) =>
    fireEvent.change(screen.getByRole("combobox", { name: label }), {
      target: { value },
    });

  it("changes when a visitor chooses another, and the server is told", async () => {
    const server = open("/", { "organizer/state": REFUSED });
    await screen.findByRole("button", { name: "Registrar mi negocio" });
    expect(document.documentElement.lang).toBe("es-PE");
    expect(server.calls.at(-1).headers["Accept-Language"]).toBe("es-PE");
    choose("Idioma", "en");
    expect(
      await screen.findByRole("button", { name: "Register my business" }),
    ).toBeInTheDocument();
    expect(document.documentElement.lang).toBe("en-PE");
    expect(document.title).toMatch(/^Secret friend/);
    expect(server.calls.at(-1).headers["Accept-Language"]).toBe("en-PE");
  });

  it("can be changed inside too", async () => {
    open("/i/codigo123", {
      invitation: {
        business: "Sol",
        event: "Fiesta",
        theme: "paper",
        welcome: "",
      },
      "participant/state": participantState(),
    });
    await screen.findByRole("heading", { name: /Hola, Ana/ });
    choose("País", "BR");
    expect(
      await screen.findByRole("heading", { name: /Olá, Ana/ }),
    ).toBeInTheDocument();
  });

  it("follows the country, which shows its flag and its name", async () => {
    open("/", { "organizer/state": REFUSED });
    const button = await screen.findByRole("button", {
      name: /^País e idioma/,
    });
    expect(button).toHaveTextContent("Español");
    expect(button.querySelector("img").src).toMatch(/PE\.svg$/);
    const countries = screen.getByRole("combobox", { name: "País" });
    const names = [...countries.options].map(({ text }) => text);
    expect(countries).toHaveDisplayValue("Perú");
    expect(names.length).toBeGreaterThan(200);
    expect(names.indexOf("Alemania")).toBeLessThan(names.indexOf("Brasil"));
    expect(names.indexOf("Brasil")).toBeLessThan(names.indexOf("España"));
    expect(names.indexOf("Egipto")).toBeLessThan(names.indexOf("Zambia"));
    choose("País", "BR");
    const changed = await screen.findByRole("button", {
      name: /^País e idioma/,
    });
    expect(changed).toHaveTextContent("Português");
    expect(changed.querySelector("img").src).toMatch(/BR\.svg$/);
  });

  it("shows the currencies in the language", async () => {
    await setLocale("en-US");
    open("/", { "organizer/state": organizerState() });
    fireEvent.click(await screen.findByRole("button", { name: "Event" }));
    expect(
      screen.getByRole("option", { name: "USD · US Dollar" }),
    ).toBeInTheDocument();
  });

  it("says the payment result in the language", async () => {
    await setLocale("en-US");
    const order = { amount: "19.00", currency: "PEN", status: "paid" };
    open("/pago/abc", { "organizer/order": order });
    await waitFor(() =>
      expect(
        screen.getByRole("heading", { name: "Payment approved" }),
      ).toBeInTheDocument(),
    );
  });
});
