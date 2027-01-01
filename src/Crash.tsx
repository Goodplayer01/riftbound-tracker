import { Component, type ReactNode } from 'react'
import { loadLang, t } from './i18n'
import { Icon } from './Icon'
import { publicAsset } from './RulesText'

/** Where an error stops React from drawing the app, it takes everything off the page, and the window has no frame with
 *  buttons of its own. So this says what happened and offers a way on. Nothing stored is touched. */
export class Crash extends Component<{ children: ReactNode }, { error?: unknown }> {
  state: { error?: unknown } = {}
  static getDerivedStateFromError(error: unknown) {
    return { error: error ?? 'unknown' }
  }
  render() {
    const { error } = this.state
    if (error === undefined) return this.props.children
    const lang = loadLang()
    return (
      <main className="crash titlebar">
        <img src={publicAsset('dante.png')} alt="" />
        <h1>{t(lang, 'crash.title')}</h1>
        <p>{t(lang, 'crash.text')}</p>
        <div className="no-drag">
          <button type="button" className="btn primary" onClick={() => void window.riftbound?.reload()}><Icon name="refresh" />{t(lang, 'crash.reload')}</button>
          <button type="button" className="btn" onClick={() => void window.riftbound?.windowClose()}>{t(lang, 'win.close')}</button>
        </div>
        {/* For a bug report. The folder is left out, because it names the user. */}
        <pre className="no-drag">{(error instanceof Error && error.stack || String(error)).replace(/file:\S*\//g, '')}</pre>
      </main>
    )
  }
}
