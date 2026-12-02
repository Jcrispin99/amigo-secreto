import { locale } from "./i18n";

let csrfToken = "";

export async function request(path, data) {
  const headers = { "Accept-Language": locale() };
  const options = { credentials: "same-origin", headers };
  if (data !== undefined) {
    const upload = data instanceof FormData;
    headers["X-CSRFToken"] = csrfToken;
    if (!upload) headers["Content-Type"] = "application/json";
    options.method = "POST";
    options.body = upload ? data : JSON.stringify(data);
  }
  const response = await fetch(`/api/${path}`, options);
  const result = await response.json();
  if (response.ok) return result;
  throw Object.assign(new Error(result.error), { status: response.status });
}

/** The state of whoever is inside, or null when nobody is. */
export async function stateOf(role) {
  try {
    return await request(`${role}/state`);
  } catch (error) {
    if (error.status === 401) return null;
    throw error;
  }
}

/** What every visitor gets: the token of the forms and how many people are free. */
export async function openSession() {
  const session = await request("session");
  csrfToken = session.csrfToken;
  return session;
}
