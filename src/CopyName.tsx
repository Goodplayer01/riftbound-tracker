import { useEffect, useState } from 'react'
import { Icon } from './Icon'
import { t, type Lang } from './i18n'

/** Puts a card's name into the clipboard, written like in a deck list, for lists put together by hand. */
export function CopyName({ lang, name }: { lang: Lang; name: string }) {
  const [done, setDone] = useState(false)
  useEffect(() => {
    if (!done) return
    const timer = setTimeout(() => setDone(false), 1500)
    return () => clearTimeout(timer)
  }, [done])
  const label = t(lang, done ? 'decks.copied' : 'card.copyName')
  return (
    <button type="button" className={`copy-name${done ? ' done' : ''}`} title={label} aria-label={label} onClick={() => { void navigator.clipboard.writeText(name).then(() => setDone(true), () => {}) }}>
      <Icon key={String(done)} name={done ? 'check' : 'copy'} size={16} />
    </button>
  )
}