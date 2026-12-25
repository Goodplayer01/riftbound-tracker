/** From 1 to 26 December Dante wears a Santa hat. Drawn in the 40 px of his round picture, its trim along the rim. */
export function SantaHat() {
  const d = new Date()
  if (d.getMonth() !== 11 || d.getDate() > 26) return null
  return (
    <svg className="santa-hat" viewBox="0 0 40 40" width="40" height="40" aria-hidden="true">
      <g transform="rotate(-24 20 20) translate(7.1 -14.5) scale(.78)">
        <path fill="#d8343a" d="M5.9 19.5c.3-9 4.9-16.3 11.4-16.3 5.7 0 9.1 7 9.9 16.3z" />
        <path fill="#b8272f" d="M17.3 3.2C10.2.8 4 4.2 2.4 11.6c3-2.4 6.3-2.6 8.8-.7 1-3.3 3-6.1 6.1-7.7z" />
        <path fill="#fbfaf7" d="M4.6 18.8q11.9-5.6 23.8 0a2.5 2.5 0 0 1-1.5 4.8q-10.4-4.4-20.8 0a2.5 2.5 0 0 1-1.5-4.8z" />
        <circle fill="#fbfaf7" cx="2.7" cy="13.3" r="3" />
      </g>
    </svg>
  )
}
