import { cardKey, printScore } from './deckHelpers.ts'
import type { Card } from './types'

/** The Legends a banner can wear: of every one the ordinary print and the overnumbered artwork. */
export const bannerPrints = (cards: Card[]) =>
  cards.filter((c) => c.types.includes('Legend') && (printScore(c) === 0 || (!!c.overnumbered && !c.signed && c.set !== 'PROMO')))

const numberOf = (id: string) => /^[a-z]+-\d+/.exec(id)?.[0] ?? ''

/** What stands for any print of a Legend: signed and plated ones show the picture of the print with their number, all
 *  others wear the ordinary one. */
export function bannerFor(c: Card, prints: Card[]): Card {
  const own = prints.filter((p) => cardKey(p) === cardKey(c))
  return own.find((p) => numberOf(p.id) === numberOf(c.id)) ?? own.find((p) => !p.overnumbered) ?? c
}

/** Where the face is on the card, in % from its left and its upper edge. Read off by hand; scripts/check_banner.mjs names
 *  the prints that are missing here. */
export const FACES: Record<string, [x: number, y: number]> = {
  'ogn-247': [68, 20], 'ogn-249': [53, 18], 'ogn-251': [54, 15], 'ogn-253': [48, 19], 'ogn-255': [44, 21], 'ogn-257': [50, 26],
  'ogn-259': [51, 24], 'ogn-261': [52, 17], 'ogn-263': [47, 32], 'ogn-265': [49, 28], 'ogn-267': [63, 22], 'ogn-269': [48, 19],
  'ogn-299': [51, 27], 'ogn-300': [50, 37], 'ogn-301': [57, 21], 'ogn-302': [40, 14], 'ogn-303': [40, 36], 'ogn-304': [51, 41],
  'ogn-305': [52, 20], 'ogn-306': [55, 17], 'ogn-307': [51, 31], 'ogn-308': [66, 26], 'ogn-309': [63, 20], 'ogn-310': [54, 18],
  'ogs-017': [50, 25], 'ogs-019': [62, 25], 'ogs-021': [52, 15], 'ogs-023': [27, 20],
  'sfd-181': [50, 36], 'sfd-183': [51, 17], 'sfd-185': [62, 27], 'sfd-187': [50, 24], 'sfd-189': [48, 25], 'sfd-193': [67, 41],
  'sfd-195': [46, 18], 'sfd-197': [50, 22], 'sfd-199': [45, 24], 'sfd-201': [52, 18], 'sfd-203': [52, 20], 'sfd-205': [56, 24],
  'sfd-240': [75, 22], 'sfd-241': [38, 22], 'sfd-242': [79, 25], 'sfd-243': [36, 25], 'sfd-244': [48, 15], 'sfd-245': [38, 36],
  'sfd-246': [51, 16], 'sfd-247': [44, 28], 'sfd-248': [76, 20], 'sfd-249': [49, 17], 'sfd-250': [36, 25], 'sfd-251': [54, 25],
  'unl-181': [54, 15], 'unl-183': [47, 24], 'unl-185': [63, 30], 'unl-187': [52, 20], 'unl-189': [48, 20], 'unl-191': [65, 18],
  'unl-193': [53, 46], 'unl-195': [56, 23], 'unl-197': [52, 14], 'unl-199': [36, 23], 'unl-201': [46, 36], 'unl-203': [67, 39],
  'unl-226': [54, 24], 'unl-227': [50, 40], 'unl-228': [52, 12], 'unl-229': [63, 18], 'unl-230': [63, 36], 'unl-231': [73, 20],
  'unl-232': [57, 31], 'unl-233': [48, 28], 'unl-234': [44, 40], 'unl-235': [50, 40], 'unl-236': [62, 45], 'unl-237': [75, 26],
  'ven-139': [56, 21], 'ven-141': [73, 20], 'ven-143': [69, 27], 'ven-145': [42, 18], 'ven-147': [53, 16], 'ven-149': [50, 18],
  'ven-151': [59, 19], 'ven-153': [54, 19], 'ven-155': [62, 26],
  'ven-189': [76, 18], 'ven-190': [59, 41], 'ven-191': [57, 13], 'ven-192': [51, 26], 'ven-193': [56, 26], 'ven-194': [44, 29],
  'ven-195': [51, 17], 'ven-196': [60, 40], 'ven-197': [57, 27],
  'rad-139': [54, 21], 'rad-141': [57, 33], 'rad-143': [52, 22], 'rad-145': [55, 15], 'rad-147': [69, 16], 'rad-149': [58, 17],
  'rad-151': [40, 17], 'rad-153': [55, 15], 'rad-155': [49, 15],
  'rad-168': [39, 25], 'rad-169': [52, 36], 'rad-170': [45, 18], 'rad-171': [38, 18], 'rad-172': [54, 26], 'rad-173': [56, 28],
  'rad-174': [39, 39], 'rad-175': [37, 19], 'rad-176': [53, 14],
  'lgc-205': [68, 11], 'lgc-223': [63, 18], 'lgc-252': [55, 16],
}
const USUAL: [number, number] = [50, 22]

/** How much wider than its place the picture is, where the place begins on the card (in % of its width, so the frame stays
 *  outside on both sides), and how far to the left in the place a face may stand. A place that fades out to the left
 *  (`.legend-art`) hides the domain signs and the inner line of the frame, a plain one leaves them out. */
const FADED = { wide: 1.24, left: 12, face: .47 }
export const PLAIN = { wide: 1.45, left: 24.5, face: .22 }
/** The gold line of the frame runs above this, the card's name below that, in % of its height. */
const LINE = 5.6
const NAME = 62

/** A small square with nothing but the face shows this much of the card's width, in %. */
const CLOSE = 38

/** The face alone, for a small square. */
export function faceClose(id: string) {
  const [x, y] = FACES[numberOf(id)] ?? USUAL
  const at = (middle: number, size: number) => ((100 * Math.min(100 - size, Math.max(0, middle - size / 2))) / (100 - size)).toFixed(1)
  return { backgroundSize: `${(10000 / CLOSE).toFixed(1)}% auto`, backgroundPosition: `${at(x, CLOSE)}% ${at(y, (CLOSE * 744) / 1039)}%` }
}

/** Puts a Legend's face in its place: about in the middle, a little lower the flatter the place is (the eyes count, not
 *  the chin), at least a fifth below the upper edge. `seen`: so much of the card's height the place shows, about. A face
 *  far to the left takes the picture's fade with it (`--in`). */
export function faceStyle(id: string, seen: number, place = FADED) {
  const [x, y] = FACES[numberOf(id)] ?? USUAL
  const across = 100 / place.wide
  const down = 100 * seen
  const left = Math.max(0, Math.min(place.left, x - place.face * across))
  const top = Math.min(NAME - down, Math.max(0, y - (.71 - .75 * seen) * down, Math.min(LINE, y - .22 * down)))
  return {
    backgroundSize: `${100 * place.wide}% auto`,
    backgroundPosition: `${((100 * left) / (100 - across)).toFixed(1)}% ${((100 * top) / (100 - down)).toFixed(1)}%`,
    '--in': `${((place.left - left) * place.wide).toFixed(1)}%`,
  }
}
