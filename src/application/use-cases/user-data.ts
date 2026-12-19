import type { AppPorts } from '../ports'

export function createUserDataUseCases(ports: AppPorts) {
  return {
    serialize: () => ports.userData.serialize(),
    parse: (text: string) => ports.userData.parse(text),
    importData: (text: string) => ports.userData.importData(text),
  }
}
