/** The designs an organizer can choose. Their colours are in styles.css and their names in Organizer.jsx. */
export const THEMES = ["christmas", "snow", "party", "love", "night"];

/** Paints the whole page. Visitors get the first design. */
export function showTheme(theme = THEMES[0]) {
  document.documentElement.dataset.theme = theme;
}
