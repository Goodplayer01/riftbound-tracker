/** Quick search over everything in the app (Ctrl+K): what matches and in which order. */
import type { IconName } from './Icon'

/** A tab, a dialog or anything else the app can do right away. `words`: more search words, both languages. */
export type SpotAction = { id: string; label: string; icon: IconName; words?: string; run: () => void }
