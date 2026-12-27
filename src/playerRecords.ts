/** Every player's record at official events in Germany and the Legend they played last, counted while the app goes
 *  through those events for the user's own matches (`loadOfficial`), so it costs no requests of its own. Riot only
 *  names a Legend at some events (since Dec 2026, those that ask for deck lists). A cache, never in a backup. */

/** `won lost drawn` and, once known, `legend day` (print id without the set size, days since 1970). */
type Packed = string

/** `rb.official.records.v1`. `from` and `done` say which events are counted, like in the user's own file. */
export type RecordsFile = { from: string; done: string[]; players: Record<string, Packed> }
/** The same while events are being counted. */
export type Tally = { from: string; done: Set<string>; players: Map<string, Packed> }

export type PlayerRecord = { wins: number; losses: number; draws: number; legend?: string; day?: number }

type RawEvent = {
  startsAt?: string
  stages?: { sections?: { rounds?: { matches?: {
    teams?: { esportsTeamId?: string; players?: { id?: string; tournamentConfig?: { deck?: { legend?: string | null } | null } | null }[] | null }[] | null
    teamOutcomes?: { esportsTeamId?: string; outcome?: string }[] | null
  }[] | null }[] | null }[] | null }[] | null
}

const DAY = 86400000
const list = <T>(v: T[] | null | undefined): T[] => (Array.isArray(v) ? v : [])
/** The last 12 characters of Riot's player id are random enough to tell everybody apart and keep the file small. */
const short = (id: string) => id.slice(-12)

function unpack(p: Packed | undefined): PlayerRecord | null {
  const m = p?.match(/^(\d+) (\d+) (\d+)(?: ([a-z0-9-]+) (\d+))?$/)
  return m ? { wins: +m[1], losses: +m[2], draws: +m[3], ...(m[4] ? { legend: m[4], day: +m[5] } : {}) } : null
}

export const recordOf = (players: Record<string, Packed>, id: string | null) => (id ? unpack(players[short(id)]) : null)

/** Legend names by Riot's print id, which has no set size: "ven-145" is our "ven-145-166", while "rad-153" is the same here. */
export function legendsByPrint(cards: { id: string; name: string; types?: string[] | null }[]) {
  return new Map(cards.filter((c) => c.types?.includes('Legend')).map((c) => [c.id.replace(/^([a-z]+-[^-]+(?:-star)?)-\d+$/, '$1'), c.name]))
}

/** Counts one event for everybody in it. Byes and matches without a result stay out. */
export function countEvent(tally: Tally, data: unknown) {
  const ev = (data as { competeTournaments?: RawEvent[] | null } | null)?.competeTournaments?.[0]
  const day = Math.floor(Date.parse(ev?.startsAt ?? '') / DAY)
  for (const m of list(ev?.stages).flatMap((s) => list(s.sections)).flatMap((s) => list(s.rounds)).flatMap((r) => list(r.matches))) {
    if (list(m.teams).length < 2) continue
    for (const team of list(m.teams)) {
      const outcome = list(m.teamOutcomes).find((o) => o.esportsTeamId === team.esportsTeamId)?.outcome
      if (outcome !== 'WIN' && outcome !== 'LOSS' && outcome !== 'TIE') continue
      for (const p of list(team.players)) {
        if (!p?.id) continue
        const r = unpack(tally.players.get(short(p.id))) ?? { wins: 0, losses: 0, draws: 0 }
        r[outcome === 'WIN' ? 'wins' : outcome === 'LOSS' ? 'losses' : 'draws']++
        const legend = p.tournamentConfig?.deck?.legend
        if (typeof legend === 'string' && /^[a-z]+-\d[a-z0-9-]*$/.test(legend) && day >= (r.day ?? 0)) Object.assign(r, { legend, day })
        tally.players.set(short(p.id), `${r.wins} ${r.losses} ${r.draws}${r.legend ? ` ${r.legend} ${r.day}` : ''}`)
      }
    }
  }
}

export const toTally = (f: RecordsFile): Tally => ({ from: f.from, done: new Set(f.done), players: new Map(Object.entries(f.players)) })
export const fromTally = (t: Tally): RecordsFile => ({ from: t.from, done: [...t.done], players: Object.fromEntries(t.players) })

/** Drops anything malformed from the stored file; null means nothing is counted yet. */
export function cleanRecords(raw: unknown): RecordsFile | null {
  const f = raw as Partial<RecordsFile> | null
  if (!f || typeof f.from !== 'string' || Number.isNaN(Date.parse(f.from)) || !Array.isArray(f.done) || !f.players || typeof f.players !== 'object') return null
  return { from: f.from, done: f.done.filter((x) => typeof x === 'string'), players: Object.fromEntries(Object.entries(f.players).filter(([, v]) => typeof v === 'string')) }
}
