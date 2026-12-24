/** A deck as a printable A4 deck registration sheet (Tournament Rules 401.2). */
import type { Lang } from './i18n'
import type { Card, Deck } from './types'

export type SheetInfo = { name: string; riotId: string; event: string; date: string }

/** The sheet as a complete HTML page for the PDF. */
export function sheetHtml(_lang: Lang, _deck: Deck, _byId: Map<string, Card>, _info: SheetInfo): string {
  return ''
}
