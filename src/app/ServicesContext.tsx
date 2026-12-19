import { createContext, useContext, type ReactNode } from 'react'
import type { AppServices } from '../application/application'
import { services } from './container'

const ServicesContext = createContext<AppServices>(services)

export function ServicesProvider({ children }: { children: ReactNode }) {
  return <ServicesContext.Provider value={services}>{children}</ServicesContext.Provider>
}

export function useServices(): AppServices {
  return useContext(ServicesContext)
}
