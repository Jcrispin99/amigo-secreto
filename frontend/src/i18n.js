import { useSyncExternalStore } from "react";
import en from "./locales/en.json";
import pt from "./locales/pt.json";

/** Spanish is the text written in the code; the others are translated in locales/. */
export const LANGUAGES = {
  es: { name: "Español", locale: "es-PE", texts: {} },
  en: { name: "English", locale: "en-US", texts: en },
  pt: { name: "Português", locale: "pt-BR", texts: pt },
};
const KEY = "language";
const listeners = new Set();
let current = firstLanguage();

/** The one chosen before, or the first of the browser's that we speak. */
export function firstLanguage() {
  const wanted = [localStorage.getItem(KEY), ...navigator.languages];
  return (
    wanted.map((code) => code?.slice(0, 2)).find((code) => LANGUAGES[code]) ??
    "es"
  );
}

export function setLanguage(language) {
  current = language;
  localStorage.setItem(KEY, language);
  listeners.forEach((changed) => changed());
}

function subscribe(changed) {
  listeners.add(changed);
  return () => listeners.delete(changed);
}

export const useLanguage = () => useSyncExternalStore(subscribe, () => current);

/** For amounts, dates and the server. */
export const locale = () => LANGUAGES[current].locale;

/** A text in the current language, with its {places} filled. */
export function t(text, values) {
  const translated = LANGUAGES[current].texts[text] ?? text;
  return translated.replace(/\{(\w+)\}/g, (_, place) => values[place]);
}

/** {n} is the number. */
export function plural(n, one, many, values) {
  return t(n === 1 ? one : many, { n, ...values });
}

export function currencyName(code) {
  const names = new Intl.DisplayNames(locale(), { type: "currency" });
  return `${code} · ${names.of(code)}`;
}
