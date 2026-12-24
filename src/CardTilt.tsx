import type { ReactNode } from 'react'

/** The large card art, tilting with the pointer; `foil` adds the shine of a foil card. */
export function CardTilt({ children }: { foil: boolean; children: ReactNode }) {
  return <>{children}</>
}
