import { countries } from "countries-list";
import { getCountryForTimezone } from "countries-and-timezones";

export const COUNTRIES = Object.keys(countries);
const FLAGS = import.meta.glob("../node_modules/country-flag-icons/3x2/*.svg", {
  query: "?url",
  import: "default",
  eager: true,
});

export const flag = (country) =>
  FLAGS[`../node_modules/country-flag-icons/3x2/${country}.svg`];

/** Countries are named in the reader's language and in its alphabetical order. */
export function countryNames(locale) {
  const names = new Intl.DisplayNames(locale, { type: "region" });
  const { compare } = new Intl.Collator(locale);
  return COUNTRIES.map((code) => ({ code, name: names.of(code) })).sort(
    (one, other) => compare(one.name, other.name),
  );
}

/** The country of the device's clock or, when it does not say it, of its browser. Nobody else is asked. */
export function countryHere() {
  const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
  const [language = "en"] = navigator.languages;
  const { region } = new Intl.Locale(language).maximize();
  return (
    getCountryForTimezone(timeZone)?.id ?? (region in countries ? region : "US")
  );
}

/** The list leaves out the Spanish of the United States. */
const spokenIn = (country) =>
  country === "US" ? ["en", "es"] : countries[country].languages;

/** The country decides. The browser chooses when the country speaks several of ours, or none. */
export function languageFor(country, ours) {
  const official = spokenIn(country).filter((code) => ours.includes(code));
  const wanted = navigator.languages
    .map((code) => code.slice(0, 2))
    .filter((code) => ours.includes(code));
  return (
    wanted.find((code) => official.includes(code)) ??
    official[0] ??
    wanted[0] ??
    "en"
  );
}
