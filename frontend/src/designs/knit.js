/** A sweater is a grid of stitches; each one is a number of yarn: 0 red, 1 white, 2 green, 3 yellow. */
export const STITCH = 13;
const COLUMNS = 30;
const ROWS = 65;
export const WIDTH = COLUMNS * STITCH;

const TREE = [
  "0001000",
  "0011100",
  "0111110",
  "0011100",
  "0111110",
  "1111111",
  "0001000",
  "0001000",
];
const GIFT = [
  "0110110",
  "0011100",
  "1111111",
  "1001001",
  "1111111",
  "1001001",
  "1001001",
  "1111111",
];
const DEER = [
  "1000100000000",
  "1010100000000",
  "0111000000000",
  "0010000000000",
  "0111000000000",
  "1111000000001",
  "0001000000010",
  "0001111111110",
  "0000111111100",
  "0000111111100",
  "0000100000100",
  "0000100000100",
  "0000100000100",
];
/** The letters of "secret friend" in every language of the app. */
const LETTERS = {
  A: "111 101 111 101 101",
  C: "111 100 100 100 111",
  D: "110 101 101 101 110",
  E: "111 100 111 100 111",
  F: "111 100 110 100 100",
  G: "111 100 101 101 111",
  H: "101 101 111 101 101",
  I: "1 1 1 1 1",
  L: "100 100 100 100 111",
  M: "10001 11011 10101 10001 10001",
  N: "1001 1101 1011 1001 1001",
  O: "111 101 101 101 111",
  R: "110 101 110 101 101",
  S: "111 100 111 001 111",
  T: "111 010 010 010 010",
  W: "10001 10001 10101 11011 10001",
};

const mirrored = (rows) => rows.map((row) => [...row].reverse().join(""));
const glyphs = (word) =>
  [...word].flatMap((letter) =>
    LETTERS[letter] ? [LETTERS[letter].split(" ")] : [],
  );
const widthOf = (word) =>
  glyphs(word).reduce((total, [row]) => total + row.length + 1, -1);

function loom() {
  const stitches = Array.from({ length: ROWS }, () => Array(COLUMNS).fill(0));
  const put = (rows, left, top, color) =>
    rows.forEach((row, y) =>
      [...row].forEach((on, x) => {
        if (on === "1") stitches[top + y][left + x] = color;
      }),
    );
  const band = (top, rows, color, every = 1) => {
    for (let y = top; y < top + rows; y++)
      for (let x = every - 1; x < COLUMNS; x += every) stitches[y][x] = color;
  };
  const zigzag = (top, color) => {
    for (let x = 0; x < COLUMNS; x++)
      stitches[top + Math.abs((x % 6) - 3)][x] = color;
  };
  return { stitches, put, band, zigzag };
}

/** A word that does not fit between the edges goes in two lines. */
function linesOf(word) {
  if (widthOf(word) <= COLUMNS - 2) return [word];
  const half = Math.ceil(word.length / 2);
  return [word.slice(0, half), word.slice(half)];
}

function writeWords({ put }, words) {
  words.flatMap(linesOf).forEach((word, line) => {
    let left = Math.floor((COLUMNS - widthOf(word)) / 2);
    for (const glyph of glyphs(word)) {
      put(glyph, left, 8 + line * 7, line ? 3 : 1);
      left += glyph[0].length + 1;
    }
  });
}

/** Each colour as one shape: runs of equal stitches, row by row. */
function shapes(stitches) {
  const drawn = { 1: "", 2: "", 3: "" };
  stitches.forEach((row, y) => {
    for (let x = 0, start = 0; x < COLUMNS; start = x) {
      while (x < COLUMNS && row[x] === row[start]) x += 1;
      const run = (x - start) * STITCH;
      if (row[start])
        drawn[row[start]] +=
          `M${start * STITCH} ${y * STITCH}h${run}v${STITCH}h-${run}z`;
    }
  });
  return Object.entries(drawn).map(([color, d]) => ({ color, d }));
}

/** With words it says them above the deer; without, it has trees. */
export function knitted(words) {
  const { stitches, put, band, zigzag } = loom();
  band(0, 5, 2);
  band(1, 1, 1, 2);
  band(3, 1, 1, 2);
  if (words.length) writeWords({ put }, words);
  else for (const left of [1, 11, 21]) put(TREE, left, 8, 1);
  const top = words.length ? 22 : 18;
  zigzag(top, 1);
  band(top + 5, 1, 2);
  put(DEER, 1, top + 8, 1);
  put(mirrored(DEER), 16, top + 8, 1);
  band(top + 22, 1, 2);
  zigzag(top + 24, 3);
  band(top + 29, 1, 2);
  for (const left of [1, 11, 21]) put(GIFT, left, top + 32, 1);
  return { height: ROWS * STITCH, paths: shapes(stitches) };
}
