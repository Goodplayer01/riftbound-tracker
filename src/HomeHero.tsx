import type { ReactNode } from 'react'
import { Ambient } from './Ambient'
import { bannerArtY } from './bannerArt'
import { cardThumb, layeredArtBackground } from './cardImages'
import { displayCardName } from './deckHelpers'
import { gameRecord, streak } from './games'
import { Icon } from './Icon'
import { t, type Lang } from './i18n'
import { pct } from './MatchupView'
import { allMatches, finishes, parseRiotId, type OfficialEvent, type OfficialFile, type OfficialPlayer } from './official'
import { Figure, RecordKey, Ring, RunFigure, WinRing } from './RecordMarks'
import type { Card } from './types'

export type OfficialState = 'idle' | 'busy' | 'error'
/** The Legend in the banner: `picked` by the user, `played` last (Riot says so), else only a `guess`. */
export type BannerLegend = { card: Card; from: 'picked' | 'played' | 'guess' }

/** The player and the official matches found for them. */
export type Profile = {
  player: OfficialPlayer | null
  file: OfficialFile | null
  state: OfficialState
  /** events checked so far while loading */
  progress: { done: number; total: number } | null
  onLink: (id: OfficialPlayer) => void
  onRefresh: () => void
  openLink: (url: string) => void
}

export const RANGES = ['30', '90', 'all'] as const
export type Range = (typeof RANGES)[number]

const SITE = 'https://playriftbound.com/events'

/** "Platz 1", "1st place". */
function placeText(lang: Lang, n: number) {
  const ending: Partial<Record<Intl.LDMLPluralRule, string>> = { one: 'st', two: 'nd', few: 'rd' }
  return t(lang, 'official.place', { n: lang === 'de' ? n : `${n}${ending[new Intl.PluralRules('en', { type: 'ordinal' }).select(n)] ?? 'th'}` })
}

/** The Legend of a banner: it runs out from the right and lights the rest. */
export function BannerArt({ legend }: { legend: BannerLegend | null }) {
  return legend && (
    <>
      <Ambient src={cardThumb(legend.card)} />
      <span className="off-art" aria-hidden style={{ backgroundImage: layeredArtBackground(legend.card), backgroundPositionY: `${bannerArtY(legend.card.id)}%` }} />
    </>
  )
}

/** The head of the home page: who plays, their Legend, and the record in the picked range. Without a Riot ID it invites
 *  to the setup (HomeSetup.tsx). */
export function HomeHero({ lang, profile, legend, events, range, onRange, onBanner, onSetup }: {
  lang: Lang
  profile: Profile
  legend: BannerLegend | null
  /** the official events in the picked range */
  events: OfficialEvent[]
  range: Range
  onRange: (r: Range) => void
  /** opens the choice of the banner's Legend */
  onBanner: () => void
  /** opens the setup, to enter or change the Riot ID */
  onSetup: () => void
}) {
  const { player, file, state, progress, onLink } = profile

  const banner = (className: string, children: ReactNode) => (
    <section className={`panel off-hero ${className}`}>
      <BannerArt legend={legend} />
      {children}
      <button type="button" className="off-tag off-pick" onClick={onBanner}><Icon name="image" size={14} />{t(lang, 'banner.change')}</button>
      {legend?.from === 'played' && <span className="off-tag off-last">{t(lang, 'official.last', { name: displayCardName(legend.card) })}</span>}
    </section>
  )

  if (!player) {
    return banner('off-link', (
      <>
        <h2>{t(lang, 'setup.title')}</h2>
        <p className="help">{t(lang, 'setup.lead')}</p>
        <button type="button" className="btn primary" onClick={onSetup}><Icon name="user" />{t(lang, 'setup.open')}</button>
      </>
    ))
  }

  const shown = allMatches(events)
  const all = gameRecord(shown)
  const best = finishes(events)[0]
  const won = shown.reduce((s, m) => s + m.won, 0)
  const lost = shown.reduce((s, m) => s + m.lost, 0)

  const locale = lang === 'de' ? 'de-DE' : 'en-GB'
  const similar = file?.similar ? parseRiotId(file.similar) : null
  const found = !!file?.events.length
  const checked = state === 'busy' && progress?.total ? progress : null
  const status = checked ? t(lang, 'official.progress', { done: checked.done, total: checked.total })
    : state === 'error' ? t(lang, 'official.unreachable')
      : state === 'busy' || !file ? t(lang, 'official.loading')
        : t(lang, 'official.asOf', { time: new Date(file.at).toLocaleString(locale, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) })

  return (
    <>
      {banner('', (
        <>
          <div className="off-top">
            {found ? <WinRing lang={lang} r={all} /> : checked && (
              <Ring parts={[['go', checked.done]]} total={checked.total}>
                <b>{pct(checked.done / checked.total)}</b>
                <small>{t(lang, 'official.checked')}</small>
              </Ring>
            )}
            <div className="off-who">
              <h2>{player.name}<small>#{player.tag}</small><button type="button" className="btn small ghost" onClick={onSetup}>{t(lang, 'official.change')}</button></h2>
              <p className="sub off-status" role="status">
                <span>{status}</span>
                {state !== 'busy' && <button type="button" className="link-btn" onClick={profile.onRefresh}><Icon name="refresh" size={12} />{t(lang, 'official.refresh')}</button>}
                <button type="button" className="link-btn" onClick={() => profile.openLink(SITE)}>playriftbound.com<Icon name="external-link" size={12} /></button>
              </p>
              {found && (
                <>
                  <RecordKey lang={lang} r={all} />
                  <div className="hand-seg">
                    {RANGES.map((r) => (
                      <button key={r} type="button" className={range === r ? 'active' : ''} aria-pressed={range === r} onClick={() => onRange(r)}>{t(lang, `value.range.${r}`)}</button>
                    ))}
                  </div>
                </>
              )}
              {file && !found && state === 'idle' && !similar && <p className="help">{t(lang, 'official.none')}</p>}
            </div>
          </div>
          {found && checked && <progress className="off-progress" max={checked.total} value={checked.done} aria-label={t(lang, 'official.loading')} />}
          {found && (
            <dl className="rec-figures">
              <Figure label={`${t(lang, shown.length === 1 ? 'official.matches.1' : 'official.matches')} ${t(lang, events.length === 1 ? 'official.atEvents.1' : 'official.atEvents', { n: events.length })}`}>{shown.length}</Figure>
              <Figure label={t(lang, 'official.gamesWon')} more={won + lost ? `${won}:${lost}` : ''}>{pct(won + lost ? won / (won + lost) : null)}</Figure>
              <RunFigure lang={lang} run={streak(shown)} />
              {best && <Figure label={t(lang, 'official.best')} more={t(lang, 'official.placeOf', { n: best.of })} title={[best.name, new Date(best.at).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' })].filter(Boolean).join(', ')}>{placeText(lang, best.rank!)}</Figure>}
            </dl>
          )}
        </>
      ))}
      {similar && (
        <div className="panel off-ask" role="status">
          <span className="grow">{t(lang, 'official.similar', { id: file!.similar! })}</span>
          <button type="button" className="btn primary" onClick={() => onLink(similar)}>{t(lang, 'official.useSimilar')}</button>
        </div>
      )}
    </>
  )
}
