import type { Lang } from './i18n'
import type { Card } from './types'
import type { YearReview } from './yearReview'

/** The year page by page, with a picture to share at the end. */
export function YearReviewView(_props: {
  lang: Lang
  review: YearReview
  onOpenCard: (c: Card) => void
  onClose: () => void
}) {
  return null
}

/** Overview banner around the turn of the year. */
export function YearBanner(_props: { lang: Lang; year: number; onOpen: () => void; onDismiss: () => void }) {
  return null
}
