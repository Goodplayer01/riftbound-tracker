/** The events the user is signed up for, found through the public player lists of Riot's event platform. */
import type { EventSearchError } from './stores'

export type MyEvent = {
  id: string
  name: string
  store: string
  city: string
  startsAt: string
  type: string | null
  registered: number
  capacity: number | null
  /** place on the waitlist, null when registered */
  waitlist: number | null
  checkedIn: boolean
}
/** `rb.official.upcoming.v1`, a cache (never in a backup). `who` / `home`: what it was searched for. */
export type MyEventsFile = { at: number; who: string; home: string; lat: number; lng: number; items: MyEvent[] }
export type MyEventsState = 'idle' | 'busy' | 'error'
export type MyEventsError = EventSearchError

export function cleanMyEvents(_raw: unknown): MyEventsFile | null {
  return null
}

/** Upcoming events around `home` whose player list holds the user. */
export async function loadMyEvents(_who: { id: string | null; name: string; tag: string }, _home: string, prev: MyEventsFile | null): Promise<MyEventsFile | null> {
  return prev
}
