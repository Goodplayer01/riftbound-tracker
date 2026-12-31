/** How far down the banner looks into a Legend's picture (background-position-y in %): most faces sit in the upper third.
 *  The overnumbered prints have pictures of their own, these heads are higher or lower. Read off the cards by hand; a print
 *  that is missing here simply gets the usual place. */
const USUAL = 13
const HEADS: Record<string, number> = {
  'ogn-300': 22, 'ogn-302': 0, 'ogn-303': 34, 'ogn-304': 36,
  'sfd-244': 0, 'sfd-245': 25, 'sfd-247': 0,
  'unl-228': 0, 'unl-229': 4, 'unl-230': 26, 'unl-234': 31, 'unl-235': 36, 'unl-236': 40,
  'ven-189': 0, 'ven-190': 35, 'ven-191': 0, 'ven-196': 4,
  'rad-170': 3, 'rad-174': 35, 'rad-174a': 35, 'rad-176': 5,
}

/** Signed and plated prints show the picture of the print with the same number ("ogn-303-star-298", "ogn-303-rc-p"). */
export const bannerArtY = (id: string) => HEADS[/^[a-z]+-\d+a?/.exec(id)?.[0] ?? ''] ?? USUAL
