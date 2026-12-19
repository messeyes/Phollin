import type { ReactNode } from 'react'
import { services } from './container'
import { ServicesContext } from './useServices'

export function ServicesProvider({ children }: { children: ReactNode }) {
  return <ServicesContext.Provider value={services}>{children}</ServicesContext.Provider>
}
