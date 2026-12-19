import { createContext, useContext } from 'react'
import type { AppServices } from '../application/application'
import { services } from './container'

export const ServicesContext = createContext<AppServices>(services)

export function useServices(): AppServices {
  return useContext(ServicesContext)
}
