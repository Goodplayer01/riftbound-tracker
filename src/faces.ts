/** Legends on a line by how likely each is beaten (ChanceField.tsx): every face stands where its chance belongs, the bigger
 *  the more often its Legend is played, above or below the ones it would cover. */

export type Face = { x: number; y: number; size: number }

const SMALL = 30
const BIG = 66
const GAP = 3

/** How far the line goes to both sides of 50 %: as far as the chances do, within reason. */
export const reachOf = (chances: number[]) => Math.min(0.3, Math.max(0.14, ...chances.map((p) => Math.abs(p - 0.5) + 0.015)))

/** Where a chance is on a line of this width. */
export const placeOf = (p: number, reach: number, width: number) => width * (0.5 + Math.min(reach, Math.max(-reach, p - 0.5)) / (2 * reach))

/** The middle of every face in px, `y` from the middle of the field. They shrink until all fit into its height. */
export function placeFaces(legends: { p: number; share: number }[], width: number, height: number): Face[] {
  const reach = reachOf(legends.map((l) => l.p))
  const most = Math.max(...legends.map((l) => l.share), 1e-9)
  const order = legends.map((_, i) => i).sort((a, b) => legends[b].share - legends[a].share || a - b)
  for (let scale = 1; ; scale *= 0.92) {
    const faces: Face[] = []
    for (const i of order) {
      const { p, share } = legends[i]
      const size = Math.round(scale * (SMALL + (BIG - SMALL) * Math.sqrt(share / most)))
      const x = Math.min(width - size / 2, Math.max(size / 2, placeOf(p, reach, width)))
      let y = 0
      // The nearest free place, by turns below and above the middle.
      for (let n = 1; order.some((o) => faces[o] && Math.hypot(faces[o].x - x, faces[o].y - y) < (faces[o].size + size) / 2 + GAP); n++) y = (n % 2 ? 2 : -2) * Math.ceil(n / 2)
      faces[i] = { x, y, size }
    }
    if (scale < 0.5 || faces.every((f) => Math.abs(f.y) + f.size / 2 <= height / 2)) return faces
  }
}
