import { useCallback, useEffect, useSyncExternalStore } from 'react'
import type { Live } from './liveJson'

/** A live data file (liveJson.ts): null until something is there, at once when it was already asked for in this session. */
export function useLive<T>(file: Live<T>, when = true): { data: T | null; failed: boolean } {
  useEffect(() => { if (when) file.load() }, [file, when])
  const hear = useCallback((fn: () => void) => {
    file.heard.add(fn)
    return () => { file.heard.delete(fn) }
  }, [file])
  return { data: useSyncExternalStore(hear, () => file.data), failed: useSyncExternalStore(hear, () => file.failed) }
}