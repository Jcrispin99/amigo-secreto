import i18next from "i18next";
import resourcesToBackend from "i18next-resources-to-backend";
import { initReactI18next, useTranslation } from "react-i18next";
import { COUNTRIES, countryHere, languageFor } from "./country";

/** Spanish is the text written in the code; the others are translated in locales/. */
export const LANGUAGES = {
  es: "Español",
  en: "English",
  pt: "Português",
  fr: "Français",
  it: "Italiano",
  de: "Deutsch",
};
const KEY = "locale";

const load = (language) =>
  language === "es" ? {} : import(`./locales/${language}.json`);

/** A locale is a language and a country, like es-PE. */
function isLocale(saved) {
  const [language, country, ...rest] = saved.split("-");
  return language in LANGUAGES && COUNTRIES.includes(country) && !rest.length;
}

export function localeIn(country) {
  return `${languageFor(country, Object.keys(LANGUAGES))}-${country}`;
}

/** The one chosen before, or the one of the country the visitor is in. */
export function firstLocale() {
  const saved = localStorage.getItem(KEY) ?? "";
  return isLocale(saved) ? saved : localeIn(countryHere());
}

export function startLanguage() {
  return i18next
    .use(resourcesToBackend(load))
    .use(initReactI18next)
    .init({
      lng: firstLocale(),
      load: "languageOnly",
      interpolation: { prefix: "{", suffix: "}", escapeValue: false },
    });
}

export function setLocale(chosen) {
  localStorage.setItem(KEY, chosen);
  return i18next.changeLanguage(chosen);
}

export const useLocale = () => useTranslation().i18n.language;

/** For amounts, dates and the server. */
export const locale = () => i18next.language;

/** A text in the current language, with its {places} filled. */
export function t(text, values) {
  return i18next.t(text, { replace: values });
}

/** {n} is the number. */
export function plural(n, one, many, values) {
  const form = new Intl.PluralRules(locale()).select(n);
  return t(form === "one" ? one : many, { n, ...values });
}

export function currencyName(code) {
  const names = new Intl.DisplayNames(locale(), { type: "currency" });
  return `${code} · ${names.of(code)}`;
}
