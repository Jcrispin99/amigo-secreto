/** The designs an organizer can choose: each one is a file in designs/ and a block of colours in styles.css. */
export const THEMES = ["paper", "poster", "mail", "machine", "sweater"];

/** Paints the whole page: the design of a team, or the organizer's panel. */
export function showTheme(theme = "panel") {
  document.documentElement.dataset.theme = theme;
}
