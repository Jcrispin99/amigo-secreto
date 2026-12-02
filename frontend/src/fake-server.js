import { vi } from "vitest";

/** A server for tests: `routes` maps a path to its answer, or to a function of the sent data. */
export function fakeServer(routes) {
  const calls = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url, options = {}) => {
      const path = url.replace("/api/", "").split("?")[0];
      const data =
        typeof options.body === "string"
          ? JSON.parse(options.body)
          : options.body;
      calls.push({ path, url, data, headers: options.headers });
      const route = routes[path] ?? {};
      const answer = typeof route === "function" ? route(data) : route;
      const status = answer.http ?? 200;
      return { ok: status < 400, status, json: async () => answer };
    }),
  );
  return {
    calls,
    sent: (path) => calls.filter((call) => call.path === path).at(-1)?.data,
  };
}

export const SESSION = { csrfToken: "token", free_people: 20 };

export const REFUSED = { http: 401, error: "Ingresa para continuar." };

export const EVENT = {
  name: "Amigo secreto 2026",
  business: "Panadería Sol",
  date: "2026-12-23",
  budget: "50.00",
  currency: "PEN",
  registration: "open",
  theme: "christmas",
};

export function organizerState(changes = {}) {
  return {
    event: EVENT,
    invite: "codigo123",
    currencies: [
      ["PEN", "Soles (Perú)"],
      ["USD", "Dólares (EE. UU.)"],
    ],
    roster: [
      {
        id: 1,
        name: "Ana Soto",
        code: "EMP-001",
        approved: false,
        gift_count: 1,
        drawn: false,
      },
      {
        id: 2,
        name: "Luis Paz",
        code: "EMP-002",
        approved: true,
        gift_count: 3,
        drawn: false,
      },
      {
        id: 3,
        name: "Rosa Gil",
        code: "EMP-003",
        approved: true,
        gift_count: 3,
        drawn: true,
      },
    ],
    billing: { people: 4, free: 20, test: true, due: null, too_big: false },
    rules: [],
    draft: [],
    awards: { published: false, categories: [] },
    ...changes,
  };
}

export function participantState(changes = {}) {
  return {
    event: EVENT,
    invite: "codigo123",
    me: { id: 1, name: "Ana Soto", approved: true, must_change_pin: false },
    gifts: [],
    recipient: null,
    colleagues: [
      { id: 2, name: "Luis Paz" },
      { id: 3, name: "Rosa Gil" },
    ],
    awards: { published: false, categories: [] },
    ...changes,
  };
}
