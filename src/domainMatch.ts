/** OR domain filter: empty selection means no filter. */
export function cardMatchesDomains(domains: string[] | undefined, selected: string[]): boolean {
  if (selected.length === 0) return true
  return (domains || []).some((d) => selected.includes(d))
}

/** The row `from` is carried to `top`: how many of the other rows lie above it there. Up and down alike, a row makes room
 *  once half of it is covered. */
export function deckDropIndex(top: number, rows: { top: number; height: number }[], from: number): number {
  const held = rows[from]
  if (!held) return 0
  return rows.filter((r, i) => i !== from && (i < from ? top : top + held.height) > r.top + r.height / 2).length
}

/** Insert fromId at a post-removal index. Same place or unknown id returns the same array. */
export function moveDeckTo<T extends { id: string }>(list: T[], fromId: string, toIndex: number): T[] {
  const i = list.findIndex((x) => x.id === fromId)
  if (i < 0) return list
  const next = list.slice()
  const [item] = next.splice(i, 1)
  const dest = Math.max(0, Math.min(next.length, toIndex))
  if (dest === i) return list
  next.splice(dest, 0, item)
  return next
}
