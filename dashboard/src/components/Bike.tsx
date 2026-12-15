/** The bicycle badge used in the map legend. The map itself draws the same glyph in MapView. */
export function Bike({ color, small }: { color: string; small?: boolean }) {
  return (
    <svg className={small ? 'bike sm' : 'bike'} viewBox="0 0 24 24" aria-hidden="true" style={{ background: color }}>
      <g fill="none" stroke="#fff" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" transform="translate(3.6 3.6) scale(.7)">
        <circle cx="5.5" cy="16" r="3.6" /><circle cx="18.5" cy="16" r="3.6" />
        <path d="M5.5 16 9.6 8.4h6.2L18.5 16M9.6 8.4 12.6 16h-7.1M15.8 8.4l-1-2.4h2.6M8.3 6h3" />
      </g>
    </svg>
  )
}
