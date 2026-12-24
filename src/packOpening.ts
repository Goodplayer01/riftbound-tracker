/** Opening boosters and displays: cards typed in by collector number, booked as pulled copies with the pack's price. */
import type { PackKind } from './copies'

export type Pull = { id: string; foil: boolean; n: number }
/** `eur` is the price of one product, `count` how many of them were opened. */
export type OpeningDraft = { id: string; set: string; kind: PackKind; count: number; eur: number | null; pulls: Pull[] }
/** A finished opening (`rb.openings.v1`, newest first). `value`: what the cards were worth that day. */
export type Opening = OpeningDraft & { at: string; value: number }

export function cleanOpenings(_raw: unknown): Opening[] {
  return []
}

export function cleanOpeningDraft(_raw: unknown): OpeningDraft | null {
  return null
}
