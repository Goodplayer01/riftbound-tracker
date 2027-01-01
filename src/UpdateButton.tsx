import { useEffect, useState } from 'react'
import { Icon, type IconName } from './Icon'
import { t, type Lang } from './i18n'

type State = 'quiet' | 'checking' | 'current' | 'offline' | 'available' | 'loading' | 'failed' | 'ready'
const ICONS: Partial<Record<State, IconName>> = { checking: 'refresh', current: 'check', offline: 'refresh', available: 'download', failed: 'refresh', ready: 'refresh' }
/** How long the answer to a click stays before the version is back. */
const ANSWER: Partial<Record<State, number>> = { current: 3000, offline: 6000 }

/** The version at the foot of the sidebar, and what there is to do about it: look for a new one, load it, start it. What
 *  the app looks up by itself when it starts only shows when there is something new. */
export function UpdateButton({ lang, version }: { lang: Lang; version: string }) {
  const [state, setState] = useState<State>('quiet')
  const [next, setNext] = useState('')
  const [percent, setPercent] = useState(0)
  const [why, setWhy] = useState('')

  /** Nobody asked for what fails before a click. */
  function fail(e: unknown) {
    // Some errors bring a whole page along.
    setWhy(String(e).split('\n')[0].slice(0, 160))
    setState((s) => (s === 'loading' ? 'failed' : s === 'checking' ? 'offline' : s))
  }

  useEffect(() => window.riftbound?.onUpdater((p) => {
    if (p.status === 'available') { setNext(p.version); setState('available') }
    if (p.status === 'not-available') setState((s) => (s === 'checking' ? 'current' : s))
    if (p.status === 'downloading') { setPercent(Math.min(100, Math.max(0, p.percent))); setState('loading') }
    if (p.status === 'downloaded') { setNext(p.version); setState('ready') }
    if (p.status === 'error') fail(p.message)
  }), [])

  useEffect(() => {
    if (!ANSWER[state]) return
    const timer = window.setTimeout(() => setState('quiet'), ANSWER[state])
    return () => window.clearTimeout(timer)
  }, [state])

  function click() {
    const app = window.riftbound
    if (state === 'ready') return void app?.installUpdate().catch(fail)
    const load = state === 'available' || state === 'failed'
    setPercent(0)
    setState(load ? 'loading' : 'checking')
    void (load ? app?.downloadUpdate() : app?.checkForUpdates())?.catch(fail)
  }

  const say = (key: string) => t(lang, `update.${key}`, { version: next, percent })
  const icon = ICONS[state]
  return (
    <button
      type="button"
      className={`version-btn is-${state}`}
      title={state === 'offline' || state === 'failed' ? `${say(`${state}Hint`)}\n${why}` : say(`${state}Hint`)}
      disabled={state === 'checking' || state === 'loading'}
      onClick={click}
    >
      {state === 'loading' && <span className="dl-bar" style={{ width: `${percent}%` }} />}
      <span key={state} className="dl-label" role="status">{icon && <Icon name={icon} size={13} />}{state === 'quiet' ? version && `v${version}` : say(state)}</span>
    </button>
  )
}
