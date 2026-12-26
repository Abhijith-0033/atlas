import { createContext, useContext } from 'react'

export type QuickCreateKey = 'tasks' | 'notes' | 'habits' | 'goals'

const Ctx = createContext<{ go: (key: string) => void; create: (entity: QuickCreateKey) => void }>({
  go: () => {},
  create: () => {},
})
export const NavProvider = Ctx.Provider
export const useNav = () => useContext(Ctx)
