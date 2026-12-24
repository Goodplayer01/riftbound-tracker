import type { GameRecord } from './games'
import type { Lang } from './i18n'
import type { MyEvent, MyEventsFile, MyEventsState } from './myEvents'

/** Overview: the next events the user is signed up for. */
export function NextEvents(_props: {
  lang: Lang
  file: MyEventsFile | null
  state: MyEventsState
  /** what is still missing before events can be found */
  needs: 'player' | 'home' | null
  /** the user's record against a player of this name, from the official matches */
  against: (name: string) => GameRecord | undefined
  onSetup: (what: 'player' | 'home') => void
  onRefresh: () => void
  /** opens the tournament deck list for this event */
  onSheet: (e: MyEvent) => void
  openLink: (url: string) => void
}) {
  return null
}
