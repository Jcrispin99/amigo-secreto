/** A design is its scenes: `backdrop` behind a form, `invite`, and `cover`, what hides the friend. */
export function design(scenes) {
  const all = { plain: () => null, ...scenes };
  return function Design({ scene, ...props }) {
    const Scene = all[scene];
    return <Scene {...props} />;
  };
}

/** How long the longest word is, so that the CSS can make its letters fit. */
export const letters = (text) => ({
  "--letters": Math.max(...text.split(" ").map((word) => word.length)),
});

/** People who prefer less movement see the result at once. */
export const calm = () =>
  Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
