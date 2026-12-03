import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";

const PASSWORD = "Nieve!Feliz2026";
const PIN = "482913";
const NEW_PIN = "739158";
const PHOTO = {
  name: "regalo.png",
  mimeType: "image/png",
  buffer: Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAADAAAAAgCAIAAADbtmxLAAAAT0lEQVR4nM3OQQEAIBCAMKSkVQxoMP9XQJZg655NicRIjMRIjMRIjMRIjMRIjMRIjMRIjMRIjMRIjMRIjMRIjMRIjMRIjMRIjMRIjL8D0wPdiQHTRpGK2gAAAABJRU5ErkJggg==",
    "base64",
  ),
};

const button = (page, name) => page.getByRole("button", { name, exact: true });

async function registerBusiness(page, business, email) {
  await page.goto("/");
  await button(page, "Registrar mi negocio").click();
  await page.getByLabel("Nombre del negocio").fill(business);
  await page.getByLabel("Correo").fill(email);
  await page.getByLabel("Contraseña").fill(PASSWORD);
  await button(page, "Crear mi evento").click();
  await expect(
    page.getByRole("heading", { name: `Hola, ${business}` }),
  ).toBeVisible();
  return page.getByLabel("Enlace de invitación").inputValue();
}

async function join(page, link, code, name) {
  await page.goto(link);
  await button(page, "Inscribirme").click();
  await page.getByLabel("Tu código").fill(code);
  await page.getByLabel("Nombres").fill(name);
  await page.getByLabel("Apellidos").fill("Prueba");
  await page.getByLabel("Clave de 6 números").fill(PIN);
  await button(page, "Listo, inscribirme").click();
  await expect(
    page.getByRole("heading", { name: new RegExp(`Hola, ${name}`) }),
  ).toBeVisible();
}

async function enter(page, link, code, pin) {
  await page.goto(link);
  await button(page, "Ya me inscribí").click();
  await page.getByLabel("Tu código").fill(code);
  await page.getByLabel("Clave de 6 números").fill(pin);
  await button(page, "Entrar").click();
}

async function saveGifts(page) {
  for (const n of [1, 2, 3]) {
    await page.getByLabel(`Regalo ${n}`, { exact: true }).fill(`Deseo ${n}`);
    await page.getByLabel(`Monto del regalo ${n}`).fill("45.90");
    await page.getByLabel(`Imagen del regalo ${n}`).setInputFiles(PHOTO);
  }
  await button(page, "Guardar mis regalos").click();
  await expect(page.getByRole("status")).toContainText("quedaron guardados");
}

async function confirm(page) {
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Confirmar" }).click();
  await expect(dialog).toBeHidden();
}

async function newPerson(browser) {
  return (
    await browser.newContext({ locale: "es-PE", timezoneId: "America/Lima" })
  ).newPage();
}

async function fitsPhone(page, name) {
  await page.setViewportSize({ width: 390, height: 844 });
  const extra = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(extra, name).toBeLessThanOrEqual(0);
  const cut = await page.evaluate(() =>
    [...document.querySelectorAll("button, nav")]
      .filter((one) => one.scrollWidth > one.clientWidth + 1)
      .map((one) => one.textContent),
  );
  expect(cut, name).toEqual([]);
  await page.setViewportSize({ width: 1440, height: 1000 });
}

/** The texts that are hard to read: their colour is too like what is behind them. */
function faint() {
  const channels = (color) => color.match(/[\d.]+/g).map(Number);
  const opaque = (color) => (channels(color)[3] ?? 1) > 0.6;
  const light = (color) =>
    channels(color)
      .slice(0, 3)
      .map((one) => one / 255)
      .map((one) =>
        one <= 0.04045 ? one / 12.92 : ((one + 0.055) / 1.055) ** 2.4,
      )
      .reduce((sum, one, at) => sum + one * [0.2126, 0.7152, 0.0722][at], 0);
  const behind = (element, x, y) => {
    for (const one of document.elementsFromPoint(x, y)) {
      if (one !== element && element.contains(one)) continue;
      const { fill, backgroundColor } = getComputedStyle(one);
      const drawn = one instanceof SVGGeometryElement && fill !== "none";
      const color = drawn ? fill : backgroundColor;
      if (opaque(color)) return color;
    }
    return getComputedStyle(document.documentElement).backgroundColor;
  };
  const hard = [];
  const screen = document.querySelector("[role=dialog]") ?? document.body;
  for (const element of screen.querySelectorAll("*")) {
    const own = [...element.childNodes].find(
      (node) => node.nodeType === 3 && node.data.trim(),
    );
    if (!own || element.closest(".guest, .wheel, option, :disabled")) continue;
    const range = document.createRange();
    range.selectNodeContents(own);
    const { left, top, width, height } = range.getBoundingClientRect();
    if (!width) continue;
    element.scrollIntoView({ block: "center" });
    const at = range.getBoundingClientRect();
    const back = behind(element, at.left + width / 2, at.top + height / 2);
    const style = getComputedStyle(element);
    const [low, high] = [light(style.color), light(back)].sort((a, b) => a - b);
    const ratio = (high + 0.05) / (low + 0.05);
    const needed = parseFloat(style.fontSize) >= 24 ? 3 : 4.5;
    if (ratio < needed || parseFloat(style.fontSize) < 12)
      hard.push(`${own.data.trim()} ${style.color} ${back} ${left} ${top}`);
  }
  return hard;
}

/** On a computer and on a phone. */
async function canBeRead(page, name) {
  const notice = button(page, "Cerrar mensaje");
  if (await notice.isVisible()) await notice.click();
  for (const width of [1440, 900, 390]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(faint), `${name} ${width}`).toEqual([]);
    const extra = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(extra, `${name} ${width}`).toBeLessThanOrEqual(0);
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
}

function seed(email, people) {
  execFileSync(
    "../.venv/bin/python",
    ["../manage.py", "seed_demo", email, people],
    {
      env: { ...process.env, POSTGRES_DB: "test_amigo" },
    },
  );
}

test("a business pays, draws and each person sees only their secret friend", async ({
  browser,
  page,
}) => {
  const failures = [];
  page.on("pageerror", (error) => failures.push(error.message));
  await page.goto("/");
  await fitsPhone(page, "entrada");
  const link = await registerBusiness(page, "Panadería Sol", "sol@example.com");
  await fitsPhone(page, "organizador");

  const ana = await newPerson(browser);
  ana.on("pageerror", (error) => failures.push(error.message));
  await ana.goto(link);
  await fitsPhone(ana, "invitacion");
  await join(ana, link, "emp-001", "Ana");
  await saveGifts(ana);
  await expect(ana.getByAltText("Imagen de Deseo 1")).toHaveJSProperty(
    "complete",
    true,
  );
  expect(
    await ana
      .getByAltText("Imagen de Deseo 1")
      .evaluate((image) => image.naturalWidth),
  ).toBeGreaterThan(0);
  await fitsPhone(ana, "regalos");
  await expect(ana.getByText("Falta que te aprueben")).toBeVisible();

  seed("sol@example.com", "24");
  await button(page, "Actualizar").click();
  await button(page, "Equipo").click();
  const row = page.locator(".player", { hasText: "Ana Prueba" });
  await button(row, "Aprobar").click();
  await expect(row).toContainText("Lista para sortear");
  await fitsPhone(page, "equipo");

  await button(page, "Sorteo").click();
  await expect(page.getByText(/pago de prueba/)).toBeVisible();
  await fitsPhone(page, "pagar");
  await page.getByRole("button", { name: /Pagar S\/\s19.00/ }).click();
  await expect(page).toHaveURL(/\/pago\//);
  await fitsPhone(page, "pago");
  await button(page, "Rechazar pago").click();
  await expect(
    page.getByRole("heading", { name: "Pago rechazado" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Volver al panel" }).click();
  await button(page, "Sorteo").click();
  await page.getByRole("button", { name: /Pagar/ }).click();
  await button(page, "Aprobar pago").click();
  await expect(
    page.getByRole("heading", { name: "Pago aprobado" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Volver al panel" }).click();

  await button(page, "Sorteo").click();
  await button(page, "Previsualizar sorteo").click();
  await expect(page.getByText("Borrador con 25 personas.")).toBeVisible();
  await button(page, "Ver parejas").click();
  const pairs = await page.locator(".draft-pairs li").allTextContents();
  expect(pairs).toHaveLength(25);
  await fitsPhone(page, "borrador");
  await button(ana, "Actualizar").click();
  await expect(ana.getByText("Espera el sorteo")).toBeVisible();

  await button(page, "Publicar sorteo").click();
  await confirm(page);
  await expect(page.getByRole("status")).toContainText("publicado");
  const anas = pairs.find((pair) => pair.startsWith("Ana Prueba → "));
  await button(ana, "Actualizar").click();
  const friend = ana.getByRole("heading", {
    name: anas.replace("Ana Prueba → ", ""),
  });
  await expect(button(ana, "Jalar el lazo")).toBeVisible();
  await expect(ana.locator(".recipient[inert]")).toHaveCount(1);
  await fitsPhone(ana, "sorpresa");
  await button(ana, "Jalar el lazo").click();
  await expect(friend).toBeFocused();
  await expect(ana.locator("main .recipient")).toHaveCount(1);
  await fitsPhone(ana, "amigo-secreto");
  await ana.reload();
  await expect(friend).toBeVisible();
  await expect(button(ana, "Jalar el lazo")).toHaveCount(0);
  expect(failures).toEqual([]);
});

test("a forgotten PIN waits, is replaced by a temporary one and must be changed", async ({
  browser,
  page,
}) => {
  const link = await registerBusiness(page, "Gimnasio", "gym@example.com");
  const luis = await newPerson(browser);
  await join(luis, link, "LUIS", "Luis");
  const other = await newPerson(browser);
  await enter(other, link, "luis", NEW_PIN);
  for (let n = 0; n < 4; n++) {
    await expect(other.getByRole("alert")).toContainText("no coinciden");
    await button(other, "Entrar").click();
    await expect(button(other, "Entrar")).toBeEnabled();
  }
  await expect(other.getByRole("alert")).toContainText("Demasiados intentos");

  await button(page, "Actualizar").click();
  await button(page, "Equipo").click();
  await button(page, "Nueva clave").click();
  await confirm(page);
  const notice = await page.getByRole("status").textContent();
  const temporary = notice.match(/\b\d{6}\b/)[0];
  await button(luis, "Actualizar").click();
  await expect(button(luis, "Inscribirme")).toBeVisible();

  await enter(luis, link, "luis", temporary);
  await expect(
    luis.getByRole("heading", { name: "Elige tu clave" }),
  ).toBeVisible();
  await expect(button(luis, "Los más")).toBeHidden();
  await luis.getByLabel("Clave actual").fill(temporary);
  await luis.getByLabel("Clave nueva").fill(NEW_PIN);
  await button(luis, "Guardar mi clave").click();
  await expect(luis.getByRole("heading", { name: /Hola, Luis/ })).toBeVisible();
});

test("a small team draws for free", async ({ page }) => {
  await registerBusiness(page, "Taller", "taller@example.com");
  await expect(page.getByText("Plan gratis · 0 de 20 personas")).toBeVisible();
  seed("taller@example.com", "20");
  await button(page, "Actualizar").click();
  await button(page, "Sorteo").click();
  await expect(page.getByRole("button", { name: /Pagar/ })).toBeHidden();
  await button(page, "Previsualizar sorteo").click();
  await expect(page.getByText("Borrador con 20 personas.")).toBeVisible();
});

test("a second business does not see the first one", async ({ page }) => {
  await registerBusiness(page, "Clínica", "clinica@example.com");
  await button(page, "Equipo").click();
  await expect(page.getByText("Todavía no hay inscritos")).toBeVisible();
});

test("people propose and vote once, and winners appear when published", async ({
  browser,
  page,
}) => {
  const link = await registerBusiness(page, "Ferretería", "fer@example.com");
  const ana = await newPerson(browser);
  await join(ana, link, "ana", "Ana");
  await button(ana, "Los más").click();
  await expect(ana.getByText("Falta que te aprueben")).toBeVisible();
  seed("fer@example.com", "6");
  await button(page, "Actualizar").click();
  await button(page, "Equipo").click();
  await button(
    page.locator(".player", { hasText: "Ana Prueba" }),
    "Aprobar",
  ).click();

  await button(ana, "Actualizar").click();
  await ana.getByLabel("Nueva categoría").fill("El más dormilón");
  await button(ana, "Proponer").click();
  await expect(ana.getByRole("status")).toContainText("la revisará");
  await fitsPhone(ana, "los-mas-vacio");

  await button(page, "Actualizar").click();
  await button(page, "Los más").click();
  await expect(page.getByText("Por aprobar")).toBeVisible();
  await fitsPhone(page, "los-mas-organizador");
  await button(page, "Aprobar").click();
  await page.getByLabel("Nueva categoría").fill("El más empeñoso");
  await button(page, "Agregar").click();
  await expect(
    page.getByRole("heading", { name: "El más empeñoso" }),
  ).toBeVisible();

  await button(ana, "Actualizar").click();
  const sleepy = ana.locator("article", { hasText: "El más dormilón" });
  const face = sleepy.getByRole("group").getByRole("button").first();
  const nominee = (await face.textContent()).slice(1);
  await face.click();
  await fitsPhone(ana, "los-mas-votar");
  await sleepy.getByRole("button", { name: "Votar" }).click();
  await confirm(ana);
  await expect(sleepy).toContainText(`Votaste por ${nominee}`);
  await expect(sleepy).toContainText("1 voto");

  await button(page, "Actualizar").click();
  await button(page, "Publicar resultados").click();
  await confirm(page);
  await button(ana, "Actualizar").click();
  await expect(sleepy.locator(".winner")).toContainText(nominee);
  await expect(ana.getByText("Nadie votó aquí.")).toBeVisible();
  await fitsPhone(ana, "los-mas-resultados");
});

const LANGUAGES = ["en", "pt", "fr", "it", "de", "es"];

async function speak(page, language) {
  await page.locator(".language-button").click();
  await page.locator(".language-panel select").nth(1).selectOption(language);
  await expect(page.locator("html")).toHaveAttribute("lang", `${language}-PE`);
  await page.keyboard.press("Escape");
}

test("the organizer chooses a design and everyone sees it", async ({
  browser,
  page,
}) => {
  test.setTimeout(180000);
  const link = await registerBusiness(page, "Café", "cafe@example.com");
  const ana = await newPerson(browser);
  await join(ana, link, "ana", "Ana");
  await button(page, "Evento").click();
  await expect(page.locator(".miniature .button")).toHaveCount(10);
  await fitsPhone(page, "presentacion");
  for (const [name, theme] of [
    ["Cartel chicha", "poster"],
    ["Correo secreto", "mail"],
    ["La máquina", "machine"],
    ["Suéter navideño", "sweater"],
    ["Papel de regalo", "paper"],
  ]) {
    await page.locator(".choice-card label", { hasText: name }).click();
    await page
      .getByLabel("Tu mensaje de invitación")
      .fill(`Con ${name}, ¡a jugar!`);
    await button(page, "Guardar presentación").click();
    await expect(page.getByRole("status")).toContainText("guardada");
    const visitor = await newPerson(browser);
    await visitor.goto(link);
    await expect(visitor.locator("html")).toHaveAttribute("data-theme", theme);
    await expect(visitor.getByText(`Con ${name}, ¡a jugar!`)).toBeVisible();
    await button(ana, "Actualizar").click();
    await expect(ana.locator(".guest")).toHaveClass(`guest guest-${theme}`);
    for (const language of LANGUAGES) {
      await speak(visitor, language);
      await fitsPhone(visitor, `${theme}-${language}`);
      await speak(ana, language);
      await fitsPhone(ana, `${theme}-${language}-dentro`);
    }
    await visitor.close();
  }
});

/** The sign that everything was shown, in each design. */
const OPENERS = {
  paper: "Jalar el lazo",
  poster: "Mostrar todo",
  mail: "Romper el sello",
  machine: "Jugar",
  sweater: "Jalar el hilo",
};

test("the organizer can try every surprise, and nothing shows before it", async ({
  page,
}) => {
  await registerBusiness(page, "Bodega", "bodega@example.com");
  await button(page, "Evento").click();
  await button(page, "Descubrir").click();
  const phone = page.locator(".phone");
  const names = ["paper", "poster", "mail", "machine", "sweater"];
  for (const [at, theme] of names.entries()) {
    await page.locator(".choice-card label").nth(at).click();
    const opener = phone.getByRole("button", { name: OPENERS[theme] });
    await expect(opener).toBeVisible();
    const title = phone.locator(".recipient-name");
    await expect(title).toHaveText("Mateo Ríos");
    /** Whether a tap on the name would land on the name, and not on what covers it. */
    const reachable = () =>
      title.evaluate((one) => {
        const { left, top, width, height } = one.getBoundingClientRect();
        const hit = document.elementFromPoint(
          left + width / 2,
          top + height / 2,
        );
        return one.contains(hit);
      });
    expect(await reachable(), theme).toBe(false);
    await opener.click();
    await expect(title).toBeFocused({ timeout: 8000 });
    await expect.poll(reachable, { message: theme, timeout: 8000 }).toBe(true);
  }
});

test("each visitor reads the language of their country and can choose another", async ({
  browser,
  page,
}) => {
  const link = await registerBusiness(page, "Hotel", "hotel@example.com");
  const abroad = await browser.newContext({
    locale: "en-US",
    timezoneId: "America/Sao_Paulo",
  });
  const visitor = await abroad.newPage();
  await visitor.goto(link);
  await expect(
    visitor.getByRole("heading", { name: "Hotel convida você" }),
  ).toBeVisible();
  await fitsPhone(visitor, "idioma-portugues");
  await button(visitor, "Já me inscrevi").click();
  await visitor.getByLabel("Seu código").fill("ana");
  await visitor.getByLabel("Senha de 6 números").fill(PIN);
  await button(visitor, "Entrar").click();
  await expect(visitor.getByRole("alert")).toContainText("não conferem");

  await page.getByRole("button", { name: "País e idioma" }).click();
  await fitsPhone(page, "idioma-elegir");
  await page.getByRole("combobox", { name: "Idioma" }).selectOption("en");
  await expect(
    page.getByRole("heading", { name: "Hello, Hotel" }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Hello, Hotel" }),
  ).toBeVisible();
  await button(page, "Event").click();
  await expect(page.getByLabel("Currency")).toContainText("PEN · Peruvian Sol");
  await fitsPhone(page, "idioma-ingles");
  for (const name of ["Home", "Team", "Draw", "The most"]) {
    await button(page, name).click();
    await fitsPhone(page, `idioma-ingles-${name}`);
  }
});

test("every language fits on a phone", async ({ browser, page }) => {
  const link = await registerBusiness(page, "Librería", "libros@example.com");
  const ana = await newPerson(browser);
  await join(ana, link, "emp-1", "Ana");
  for (const [who, count] of [
    [page, 5],
    [ana, 2],
  ])
    for (const language of LANGUAGES) {
      await speak(who, language);
      const tabs = who.locator(".nav-item, .guest-tabs button");
      await expect(tabs).toHaveCount(count);
      for (let n = 0; n < count; n++) {
        await tabs.nth(n).click();
        await fitsPhone(who, `${language}-${n}`);
      }
    }
});

test("everything in the panel can be read", async ({ browser, page }) => {
  test.setTimeout(120000);
  await page.goto("/");
  await canBeRead(page, "entrada");
  await button(page, "Ya tengo cuenta").click();
  await canBeRead(page, "ingreso");
  const link = await registerBusiness(page, "Vivero", "vivero@example.com");
  await canBeRead(page, "casilla 1");
  for (const name of ["Ana", "Luis"])
    await join(await newPerson(browser), link, name, name);
  await button(page, "Actualizar").click();
  await expect(page.getByText("Vas por la casilla 2 de 4.")).toBeVisible();
  await canBeRead(page, "casilla 2");
  seed("vivero@example.com", "9");
  await button(page, "Equipo").click();
  await button(page, "Actualizar").click();
  await canBeRead(page, "equipo");
  await page.getByRole("button", { name: "Por aprobar 2" }).click();
  await expect(page.locator(".player")).toHaveCount(2);
  await button(page, "Los más").click();
  await page.getByLabel("Nueva categoría").fill("El más alegre");
  await button(page, "Agregar").click();
  await canBeRead(page, "los más");
  await button(page, "Evento").click();
  await canBeRead(page, "evento");
  await button(page, "Cerrar inscripciones").click();
  await canBeRead(page, "pregunta");
  await page.keyboard.press("Escape");
  await button(page, "Sorteo").click();
  await canBeRead(page, "sorteo");
  await button(page, "Previsualizar sorteo").click();
  await button(page, "Ver parejas").click();
  await canBeRead(page, "borrador");
  await button(page, "Publicar sorteo").click();
  await confirm(page);
  await expect(
    page.getByText("9 personas ya tienen amigo secreto."),
  ).toBeVisible();
  await canBeRead(page, "publicado");
});
