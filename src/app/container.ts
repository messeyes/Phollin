import { createApplication } from '../application/application'
import { createAdapters } from '../infrastructure/adapters/create-adapters'

export const services = createApplication(createAdapters())
