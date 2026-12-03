const COLORS = ["#ff6b4a", "#ffd84d", "#46e8b8", "#ff4f9a", "#5cc8ff"];
const FEWEST_SLICES = 8;
const MOST_NAMES = 24;
const LONGEST_NAME = 12;

const place = (turn) => {
  const angle = 2 * Math.PI * turn;
  return `${200 + 190 * Math.sin(angle)} ${200 - 190 * Math.cos(angle)}`;
};

/** The last slice touches the first one, so it takes another colour. */
const colorOf = (at, slices) =>
  COLORS[at === slices - 1 && at % 5 === 0 ? 2 : at % 5];

function shortName(name) {
  const [first] = name.split(" ");
  return first.length > LONGEST_NAME
    ? `${first.slice(0, LONGEST_NAME - 1)}…`
    : first;
}

function Slice({ at, slices, name }) {
  const middle = ((at + 0.5) / slices) * 360;
  return (
    <>
      <path
        className="slice"
        d={`M200 200L${place(at / slices)}A190 190 0 0 1 ${place((at + 1) / slices)}z`}
        fill={colorOf(at, slices)}
      />
      {name && (
        <text
          transform={`rotate(${middle - 90} 200 200)`}
          x="380"
          y="206"
          textAnchor="end"
          fill="#12054f"
        >
          {shortName(name)}
        </text>
      )}
    </>
  );
}

/** Everyone who is ready, around a wheel. It spins once more each time `turns` grows. */
export default function Wheel({ names, turns }) {
  const slices = Math.max(names.length, FEWEST_SLICES);
  const written = names.length <= MOST_NAMES ? names : [];
  return (
    <div className="wheel" style={{ "--turns": turns }} aria-hidden="true">
      <svg className="wheel-disc" viewBox="0 0 400 400">
        <circle cx="200" cy="200" r="198" fill="#12054f" />
        {Array.from({ length: slices }, (_, at) => (
          <Slice key={at} at={at} slices={slices} name={written[at]} />
        ))}
        <circle cx="200" cy="200" r="46" fill="#fff" />
        <circle cx="200" cy="200" r="22" fill="#c4270b" />
      </svg>
      <svg className="wheel-pin" viewBox="0 0 60 60">
        <path d="M6 4h48L30 56z" fill="#fff" />
      </svg>
    </div>
  );
}
