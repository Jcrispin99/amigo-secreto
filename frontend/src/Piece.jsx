/** The organizer's piece: it walks the board. */
export default function Piece({ className, ...place }) {
  return (
    <svg
      className={className}
      viewBox="0 0 80 110"
      aria-hidden="true"
      {...place}
    >
      <ellipse cx="40" cy="100" rx="34" ry="9" fill="#12054f" opacity=".3" />
      <path d="M14 98c0-30 12-34 16-46h20c4 12 16 16 16 46z" fill="#ff4f9a" />
      <circle cx="40" cy="34" r="25" fill="#ff4f9a" />
      <circle cx="32" cy="32" r="4" fill="#12054f" />
      <circle cx="48" cy="32" r="4" fill="#12054f" />
      <path
        d="M32 42q8 8 16 0"
        fill="none"
        stroke="#12054f"
        strokeWidth="4"
        strokeLinecap="round"
      />
    </svg>
  );
}
