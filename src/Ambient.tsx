/** The card's own art as a soft glow behind its panel (the parent needs its own stacking context). */
export function Ambient({ src }: { src?: string }) {
  return src ? <span className="ambient" aria-hidden style={{ backgroundImage: `url("${src}")` }} /> : null
}
